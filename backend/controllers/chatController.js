import geminiService from '../services/geminiService.js';
import classifyIntent from '../services/intentClassifier.js';
import routeQuery from '../services/queryRouter.js';
import buildGroundedContext from '../services/contextBuilder.js';
import buildChatPrompt from '../services/promptBuilder.js';

/**
 * Handles chat inquiries using Gemini Flash 3.
 * Orchestrates: Intent Classification -> Query Routing -> Conditional Context Building -> Prompt Assembly -> Gemini 3 Reasoning.
 * Enforces a 20-second timeout limit, returning a retry status on timeout.
 */
export async function handleChat(req, res) {
  const { message, context, history = [] } = req.body;

  if (!context) {
    return res.status(400).json({ error: "Unified context object is required for context-aware reasoning." });
  }

  let timeoutCleared = false;
  
  // 20 second timeout promise
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      if (!timeoutCleared) {
        reject(new Error('TIMEOUT'));
      }
    }, 20000);
  });

  try {
    const runPipeline = async () => {
      let classification = { intent: 'General Conversation', confidence: 0.9, stadiumId: null, queryKeywords: [] };
      let routing = { shouldQueryFirestore: false, collections: [], groundingReason: 'Default fallback route' };
      let groundedContext = {};
      let collectionsUsed = [];
      let grounded = false;

      // 1. Intent Classification
      try {
        classification = await classifyIntent(message);
      } catch (err) {
        console.error('[chatController] Intent Classifier failed, using defaults:', err.message);
      }

      // 2. Query Routing
      try {
        routing = routeQuery(classification);
      } catch (err) {
        console.error('[chatController] Query Router failed, using defaults:', err.message);
      }

      // 3. Conditional Firestore Retrieval (Context Builder)
      try {
        if (routing.shouldQueryFirestore) {
          const contextResult = await buildGroundedContext(context, routing, classification.stadiumId);
          groundedContext = contextResult.groundedContext;
          collectionsUsed = contextResult.collectionsUsed;
          grounded = contextResult.grounded;
        }
      } catch (err) {
        console.error('[chatController] Context Builder retrieval failed:', err.message);
      }

      // 4. Prompt Engineering
      const { systemInstruction, prompt } = buildChatPrompt(
        classification,
        routing,
        groundedContext,
        context,
        message,
        history
      );

      // 5. Gemini 3 Flash Generation
      const result = await geminiService.getGroundedChatResponse(systemInstruction, prompt, message, context);

      // 6. Response Confidence & Source Attribution Metadata
      result.metadata = {
        source: routing.shouldQueryFirestore ? "firestore+gemini" : "gemini",
        grounded: routing.shouldQueryFirestore && grounded,
        collectionsUsed,
        confidence: classification.confidence
      };

      return result;
    };

    // Race chat completion pipeline against the 20-second limit
    const result = await Promise.race([runPipeline(), timeoutPromise]);
    timeoutCleared = true;
    
    return res.status(200).json(result);
  } catch (error) {
    timeoutCleared = true;
    
    if (error.message === 'TIMEOUT') {
      console.warn('[chatController] Request timed out after 20 seconds. Sending retry token.');
      return res.status(503).json({
        status: "processing",
        retry: true
      });
    }
    
    console.error('[chatController] Exception in chat processing pipeline:', error.message);
    return res.status(500).json({ error: "Failed to resolve AI response" });
  }
}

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
      const startTime = Date.now();
      const result = await geminiService.getGroundedChatResponse(systemInstruction, prompt, message, context);
      const durationMs = Date.now() - startTime;

      // 6. Fallback detection
      const fallbackTriggered = !!result._isMock;
      delete result._isMock;

      // 7. Response Confidence & Source Attribution Metadata
      result.metadata = {
        source: fallbackTriggered ? "mock-fallback" : (routing.shouldQueryFirestore ? "firestore+gemini" : "gemini"),
        grounded: routing.shouldQueryFirestore && grounded,
        collectionsUsed,
        confidence: classification.confidence,
        fallbackTriggered
      };

      // 8. Structured Chat Trace logging in Development builds
      if (process.env.NODE_ENV !== 'production') {
        console.log('\n=================== AURA CHAT TRACE ===================');
        console.log(`[Trace] 1. Intent detected: ${classification.intent} (${classification.confidence})`);
        console.log(`[Trace] 2. Firestore queried?: ${routing.shouldQueryFirestore}`);
        console.log(`[Trace] 3. Collections queried: ${routing.collections.join(', ') || 'None'}`);
        console.log(`[Trace] 4. Documents retrieved: ${collectionsUsed.join(', ') || 'None'}`);
        console.log(`[Trace] 5. Gemini prompt generated:\n--- System Instruction ---\n${systemInstruction}\n--- Prompt ---\n${prompt}`);
        console.log(`[Trace] 6. Gemini response received (in ${durationMs}ms):\n${JSON.stringify(result, null, 2)}`);
        console.log(`[Trace] 7. Structured Metrics:`);
        console.log(`         - Intent: ${classification.intent}`);
        console.log(`         - Firestore Queried: ${routing.shouldQueryFirestore}`);
        console.log(`         - Collections Used: ${collectionsUsed.join(', ') || 'None'}`);
        console.log(`         - Gemini Invoked: ${!fallbackTriggered}`);
        console.log(`         - Gemini Response Time: ${durationMs}ms`);
        console.log(`         - Fallback Triggered: ${fallbackTriggered}`);
        console.log(`         - Final Response Source: ${result.metadata.source}`);
        console.log('========================================================\n');

        result.metadata.trace = {
          intent: classification.intent,
          intentConfidence: classification.confidence,
          firestoreQueried: routing.shouldQueryFirestore,
          collectionsQueried: routing.collections,
          collectionsUsed,
          geminiInvoked: !fallbackTriggered,
          geminiResponseTimeMs: durationMs,
          fallbackTriggered,
          finalResponseSource: result.metadata.source,
          systemInstruction,
          prompt
        };
      }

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

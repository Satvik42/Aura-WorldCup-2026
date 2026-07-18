import geminiService from '../services/geminiService.js';

/**
 * Handles chat inquiries using Gemini Flash 3.5.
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
    const chatPromise = geminiService.getChatResponse(message, context, history);
    
    // Race chat completion against the 20-second limit
    const result = await Promise.race([chatPromise, timeoutPromise]);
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
    
    console.error('[chatController] Exception in chat processing:', error.message);
    return res.status(500).json({ error: "Failed to resolve AI response" });
  }
}

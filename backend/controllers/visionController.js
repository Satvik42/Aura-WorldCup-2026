import geminiService from '../services/geminiService.js';

/**
 * Handles Vision Analysis from uploaded stadium photos (signs, directions, exits).
 * Translates texts to target language, describes items, and offers directions.
 * Enforces a 45-second timeout constraint.
 */
export async function handleVision(req, res) {
  const { image, context } = req.body;

  if (!image) {
    return res.status(400).json({ error: "Base64 encoded image string is required." });
  }
  if (!context) {
    return res.status(400).json({ error: "Context is required for vision reasoning." });
  }

  let timeoutCleared = false;

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      if (!timeoutCleared) {
        reject(new Error('TIMEOUT'));
      }
    }, 45000); // 45-second vision timeout limit
  });

  try {
    // Process base64 image data
    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, 'base64');
    
    // Default MIME type to image/jpeg if not extractable
    let mimeType = 'image/jpeg';
    const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,/);
    if (matches && matches[1]) {
      mimeType = matches[1];
    }

    const visionPromise = geminiService.getVisionAnalysis(buffer, mimeType, context);
    const result = await Promise.race([visionPromise, timeoutPromise]);
    timeoutCleared = true;

    return res.status(200).json(result);
  } catch (error) {
    timeoutCleared = true;

    if (error.message === 'TIMEOUT') {
      console.warn('[visionController] Vision processing timed out (45s).');
      return res.status(503).json({
        status: "processing",
        retry: true
      });
    }

    console.error('[visionController] Error in vision analysis:', error.message);
    return res.status(500).json({ error: "Failed to process image sign" });
  }
}

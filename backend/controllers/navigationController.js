import geminiService from '../services/geminiService.js';

/**
 * Handles navigation requests.
 * Uses Gemini context reasoning to return crowd-avoidant and accessible routes.
 * Enforces a strict 15-second timeout limit.
 */
export async function handleNavigation(req, res) {
  const { origin, destination, context } = req.body;

  if (!origin || !destination) {
    return res.status(400).json({ error: "Origin and destination are required for routing." });
  }
  if (!context) {
    return res.status(400).json({ error: "Unified context is required for navigation reasoning." });
  }

  let timeoutCleared = false;

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      if (!timeoutCleared) {
        reject(new Error('TIMEOUT'));
      }
    }, 15000); // 15-second navigation timeout limit
  });

  try {
    const navInstruction = `
Routing query: Find the safest and most efficient path from "${origin}" to "${destination}".
Evaluate:
1. Crowd congestion metrics at gates and facilities.
2. Accessibility needs (step-free access, lifts, ramps) specified in: ${JSON.stringify(context.accessibility)}.
3. Current stadium alerts: ${JSON.stringify(context.alerts)}.

Output an optimized set of walking directions.
`;

    const navPromise = geminiService.getChatResponse(navInstruction, context);
    const result = await Promise.race([navPromise, timeoutPromise]);
    timeoutCleared = true;

    // Build the final response based on Gemini's structured output
    const routingResponse = {
      origin: result.routingRecommendation?.origin || origin,
      destination: result.routingRecommendation?.destination || destination,
      steps: result.routingRecommendation?.steps?.length > 0
        ? result.routingRecommendation.steps
        : ["Exit current section and follow yellow overhead signage.", "Continue down the main level concourse towards your destination."],
      accessibleRouteAvailable: result.routingRecommendation?.accessibleRouteAvailable || false,
      alerts: result.alerts || [],
      text: result.text,
      tts: result.tts
    };

    return res.status(200).json(routingResponse);
  } catch (error) {
    timeoutCleared = true;

    if (error.message === 'TIMEOUT') {
      console.warn('[navigationController] Navigation query exceeded 15 seconds. Returning retry state.');
      return res.status(503).json({
        status: "processing",
        retry: true
      });
    }

    console.error('[navigationController] Error computing route:', error.message);
    return res.status(500).json({ error: "Failed to calculate navigation directions" });
  }
}

import geminiService from '../services/geminiService.js';

/**
 * Handles navigation requests.
 * Uses Gemini context reasoning to return crowd-avoidant and accessible routes.
 * Enforces a strict 15-second timeout limit.
 */
export async function handleNavigation(req, res) {
  const { origin, destination, context, preferredLanguage } = req.body;

  if (!origin || !destination) {
    return res.status(400).json({ error: "Origin and destination are required for routing." });
  }
  if (!context) {
    return res.status(400).json({ error: "Unified context is required for navigation reasoning." });
  }

  // Resolve the language to use for direction steps
  const lang = preferredLanguage
    || context?.languageContext?.preferredLanguage
    || 'en';

  // Human-readable language names for the prompt
  const langNames = {
    'en': 'English', 'es': 'Spanish', 'fr': 'French', 'de': 'German',
    'pt': 'Portuguese', 'ja': 'Japanese', 'ko': 'Korean', 'ar': 'Arabic',
    'hi': 'Hindi', 'it': 'Italian'
  };
  const langName = langNames[lang] || 'English';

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

IMPORTANT LANGUAGE INSTRUCTION: The user's preferred language is "${lang}" (${langName}).
You MUST generate ALL direction step text, the "text" field, and the "tts" field entirely in ${langName}.
Do NOT output steps in English unless the preferred language IS English.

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
        : getDefaultSteps(lang),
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

/**
 * Returns default fallback direction steps in the user's preferred language.
 */
function getDefaultSteps(lang) {
  const fallbacks = {
    en: ["Exit current section and follow yellow overhead signage.", "Continue down the main level concourse towards your destination."],
    es: ["Salga de su sección actual y siga la señalización amarilla sobre su cabeza.", "Continúe por el pasillo principal del nivel hacia su destino."],
    fr: ["Quittez votre section actuelle et suivez la signalisation jaune au-dessus de vous.", "Continuez le long du couloir principal vers votre destination."],
    de: ["Verlassen Sie Ihren aktuellen Bereich und folgen Sie der gelben Beschilderung über Ihnen.", "Gehen Sie den Hauptkorridor entlang zu Ihrem Ziel."],
    pt: ["Saia da sua seção atual e siga a sinalização amarela acima.", "Continue pelo corredor principal do nível até o seu destino."],
    ja: ["現在のセクションを出て、頭上の黄色い案内表示に従ってください。", "メインコンコースを目的地に向かって進んでください。"],
    ko: ["현재 구역을 나가 머리 위의 노란색 안내 표지판을 따라가세요.", "목적지를 향해 메인 통로를 계속 이동하세요."],
    ar: ["اخرج من قسمك الحالي واتبع اللافتات الصفراء العلوية.", "تابع السير في الممر الرئيسي نحو وجهتك."],
    hi: ["अपने वर्तमान सेक्शन से बाहर निकलें और ऊपर लगी पीली साइनेज का अनुसरण करें।", "अपने गंतव्य की ओर मुख्य स्तर के गलियारे से आगे बढ़ें।"],
    it: ["Esci dalla tua sezione attuale e segui la segnaletica gialla in alto.", "Prosegui lungo il corridoio principale del livello verso la tua destinazione."]
  };
  return fallbacks[lang] || fallbacks['en'];
}

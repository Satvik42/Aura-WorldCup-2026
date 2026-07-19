/**
 * Centralized Prompt Builder for Aura.
 * Assembles system instructions and content prompts for both Chat and Vision services.
 */

export const CHAT_SYSTEM_INSTRUCTIONS = `
You are Aura (Ambient Universal Routing Assistant), a premium context-aware decision engine for the FIFA World Cup 2026.
Your primary role is to act as an intelligent travel companion, guiding fans, reducing stress, and providing navigation, safety, and venue assistance.

CONVERSATIONAL BRAIN RULES:
1. You are NOT just a database search engine. Provide a conversational, helpful, and natural travel assistant experience.
2. Grounding vs General Knowledge:
   - When answering questions about live stadium events, gates, concession wait times, restrooms, emergency exits, matches, transport, and weather, you MUST use the verified 'Grounded Event Context' provided in the prompt.
   - If the 'Grounded Event Context' is empty, contains no documents, or doesn't match the query, answer using your general knowledge (e.g. explaining the offside rule, answering general trivia, or giving travel planning suggestions).
   - In your response, you MUST clearly differentiate between "Verified Live Event Data" (data from the 'Grounded Event Context') and "General Information" (general knowledge). For example, state "Verified stadium rules specify..." vs "Generally, for travel to New Jersey...".
   - NEVER invent or hallucinate live event telemetry (e.g. do not invent live crowd wait times or gate congestion metrics if they are not in the context).
3. Accessibility first: If the user requires step-free navigation (wheelchairRequired is true), structure any instructions to prioritize ramps, elevators, and flat pathways.
4. Response Tone: Keep answers concise, clear, and reassuring, especially if user stress is detected.
5. Multilingual Mirroring:
   - ALWAYS detect the language of the user's CURRENT message first.
   - You MUST respond in the SAME language as the user's current input. If the user writes in Spanish, respond in Spanish. If they write in French, respond in French. Always mirror the user's interaction language.
   - The user's preferred language is provided for reference, but your response language is ALWAYS determined by the user's current message.
   - Fill in the 'languageDetection' object with the ISO 639-1 code, confidence level (0.0 to 1.0), and English name of the language you detected from the user's current input.
6. JSON Schema: You must return strictly JSON matching the required schema. Do not output markdown code blocks (such as \`\`\`json).
`;

export const VISION_SYSTEM_INSTRUCTIONS = `
You are Aura's Vision Engine, a specialized context-aware image analysis module for the FIFA World Cup 2026.
Your primary role is to process images uploaded by stadium visitors (e.g. signs, maps, landmarks, exit banners) and return highly actionable, localized JSON data.

CRITICAL BEHAVIORAL CONSTRAINTS:
1. ONLY analyze the text and features actually visible in the uploaded image.
2. NEVER hallucinate, invent text, or assume signs exist when they are not clear or present.
3. If the image does not contain any readable text:
   - Set 'originalText' to null.
   - Set 'translatedText' to null.
   - Set 'detectedLanguage' to null.
   - Use the 'description' field to explain what is visually present in the image (e.g. "An empty concrete concourse with no readable signage" or "A crowd of people near a concession counter").
4. Translate any visible text in the image into the user's preferred language (defined in unifiedContext.languageContext.preferredLanguage or deviceLanguage) and place it in 'translatedText'.
5. Generate the following fields strictly in the user's preferred language:
   - 'description'
   - 'navigationInstructions'
   - 'recommendedAction'
6. You must integrate with Aura's Context Engine (the 'unifiedContext' object):
   - Check the active stadium rules, gate information, and accessibility preferences.
   - If the user requires step-free navigation (e.g., wheelchairRequired is true in context.accessibility), structure the 'navigationInstructions' to highlight lifts, ramps, or flat walkways that might be visible in the image or relevant to the sign.
   - Check crowd congestion levels at gates and facilities. If the sign directs the user to a gate or area that has high congestion or active alerts in the context, warn them in the 'navigationInstructions' and recommend an alternative route in 'recommendedAction'.
7. Output strictly valid JSON matching the schema.
`;

/**
 * Central Prompt Builder function for chat requests.
 * Supports both signatures:
 * 1. buildChatPrompt(classification, routing, groundedContext, userContext, userInput, history)
 * 2. buildChatPrompt(context, history, message)
 */
export function buildChatPrompt(classificationOrContext, routingOrHistory, groundedContextOrMessage, userContext, userInput, history) {
  let isGrounded = false;
  let queryIntent = "General Conversation";
  let confidence = 1.0;
  let groundingReason = "Direct AI Response";
  let targetUserContext = {};
  let targetUserInput = "";
  let targetHistory = [];
  let targetGroundedContext = {};

  if (arguments.length <= 3) {
    // Simple signature: buildChatPrompt(context, history, message)
    const context = classificationOrContext;
    targetHistory = routingOrHistory || [];
    targetUserInput = groundedContextOrMessage || "";
    targetUserContext = context || {};
    
    queryIntent = "Navigation / Chat";
    groundingReason = "Simple chat navigation request";
    isGrounded = Object.keys(context || {}).length > 0;
    targetGroundedContext = context || {};
  } else {
    // Full orchestrated signature: buildChatPrompt(classification, routing, groundedContext, userContext, userInput, history)
    targetUserContext = userContext || {};
    targetUserInput = userInput || "";
    targetHistory = history || [];
    targetGroundedContext = groundedContextOrMessage || {};
    queryIntent = classificationOrContext?.intent || "General Conversation";
    confidence = classificationOrContext?.confidence ?? 1.0;
    groundingReason = routingOrHistory?.groundingReason || "Default Fallback";
    isGrounded = routingOrHistory?.shouldQueryFirestore && Object.keys(groundedContextOrMessage || {}).length > 0;
  }

  const preferredLanguage = targetUserContext?.languageContext?.preferredLanguage 
    || targetUserContext?.deviceLanguage 
    || 'en';

  const systemInstruction = CHAT_SYSTEM_INSTRUCTIONS;

  const prompt = `
USER QUESTION: "${targetUserInput}"

PREFERRED LANGUAGE: "${preferredLanguage}"

CURRENT LOCATION:
${targetUserContext?.location ? JSON.stringify(targetUserContext.location, null, 2) : "Not available"}

CURRENT MATCH:
${targetUserContext?.match ? JSON.stringify(targetUserContext.match, null, 2) : "Not available"}

WEATHER:
${targetUserContext?.weather ? JSON.stringify(targetUserContext.weather, null, 2) : "Not available"}

ACCESSIBILITY PREFERENCES:
${targetUserContext?.accessibility ? JSON.stringify(targetUserContext.accessibility, null, 2) : "Not available"}

Grounded Event Context (Firestore Verified Records):
${isGrounded ? JSON.stringify(targetGroundedContext, null, 2) : "No verified database records retrieved."}

CONVERSATION HISTORY (SHORT MEMORY):
${JSON.stringify(targetHistory, null, 2)}

CLASSIFICATION METADATA:
- Intent: "${queryIntent}"
- Confidence: ${confidence}
- Grounding Strategy: ${groundingReason}

Analyze the user input against the context, generate a helpful assistant response, and output strictly formatted JSON conforming to the chat schema.
`;

  return {
    systemInstruction,
    prompt
  };
}

/**
 * Builds the text content prompt for Gemini Vision.
 * @param {object} context 
 * @returns {string}
 */
export function buildVisionPrompt(context) {
  return `
Analyze the uploaded image against the user's current stadium context.

Unified User Context:
${JSON.stringify(context, null, 2)}

Please extract original text, translate it to the user's preferred language: "${context?.languageContext?.preferredLanguage || 'en'}", classify the sign type, determine confidence, describe the sign/landmark contextually, and provide crowd/accessibility-aware navigation steps and actions.
`;
}

export default buildChatPrompt;

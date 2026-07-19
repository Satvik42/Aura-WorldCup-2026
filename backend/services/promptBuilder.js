/**
 * Assembles the system instructions and user prompt for Gemini.
 * @param {object} classification - Classification details (intent, keywords)
 * @param {object} routing - Routing decision (shouldQueryFirestore, collections)
 * @param {object} groundedContext - Retrieved Firestore data
 * @param {object} userContext - Current user telemetry from frontend
 * @param {string} userInput - The user's input message
 * @param {array} history - Previous chat logs
 * @returns {{systemInstruction: string, prompt: string}}
 */
export function buildChatPrompt(classification, routing, groundedContext, userContext, userInput, history) {
  const isGrounded = routing.shouldQueryFirestore && Object.keys(groundedContext).length > 0;

  const systemInstruction = `
You are Aura (Ambient Universal Routing Assistant), a premium context-aware decision engine for the FIFA World Cup 2026.
Your primary role is to act as an intelligent travel companion, guiding fans, reducing stress, and providing navigation, safety, and venue assistance.

CONVERSATIONAL BRAIN RULES:
1. You are NOT just a database search engine. Provide a conversational, helpful, and natural travel assistant experience.
2. Grounding vs General Knowledge:
   - When answering questions about live stadium events, gates, concession wait times, restrooms, emergency exits, matches, transport, and weather, you MUST use the verified 'groundedContext' provided.
   - If the 'groundedContext' is empty or doesn't contain matching database documents, answer using your general knowledge (e.g. explaining the offside rule, answering general trivia, or giving travel planning suggestions).
   - In your response, clearly differentiate between "Verified Live Event Data" (data from the 'groundedContext') and "General Information" (general knowledge). For example, state "Verified stadium rules specify..." vs "Generally, for travel to New Jersey...".
   - NEVER invent or hallucinate live event telemetry (e.g. do not invent live crowd wait times or gate congestion metrics if they are not in the context).
3. Accessibility first: If the user requires step-free navigation (wheelchairRequired is true), structure any instructions to prioritize ramps, elevators, and flat pathways.
4. Response Tone: Keep answers concise, clear, and reassuring.
5. Multilingual Mirroring: Detect the language of the user's message and respond entirely in the same language. The 'detectedLanguage' field in your JSON output must reflect the user's current input language.
6. JSON Schema: You must return strictly JSON matching the required schema. Do not output markdown code blocks (such as \`\`\`json).
`;

  const prompt = `
User Input: "${userInput}"

Detected Query Intent: "${classification.intent}"
Intent Confidence: ${classification.confidence}
Grounding Strategy: ${routing.groundingReason}

User Context (Telemetry & Preferences):
${JSON.stringify({
  location: userContext.location,
  accessibility: userContext.accessibility,
  preferences: userContext.preferences,
  languageContext: userContext.languageContext
}, null, 2)}

Grounded Event Context (Firestore Verified Records):
${isGrounded ? JSON.stringify(groundedContext, null, 2) : "No verified database records retrieved."}

Chat History:
${JSON.stringify(history, null, 2)}

Analyze the user input against the context, generate a helpful assistant response, and output strictly formatted JSON conforming to the chat schema.
`;

  return {
    systemInstruction,
    prompt
  };
}

export default buildChatPrompt;

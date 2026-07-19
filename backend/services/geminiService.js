import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { 
  CHAT_SYSTEM_INSTRUCTIONS, 
  VISION_SYSTEM_INSTRUCTIONS, 
  buildChatPrompt, 
  buildVisionPrompt 
} from '../prompts/contextPrompts.js';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-3-flash';

let ai = null;
if (apiKey) {
  try {
    ai = new GoogleGenAI({ apiKey });
    console.log(`[GeminiService] Initialized Google Gen AI Client using model: ${modelName}`);
  } catch (error) {
    console.error('[GeminiService] Error initializing GoogleGenAI:', error.message);
  }
} else {
  console.warn('[GeminiService] GEMINI_API_KEY is missing. Running in MOCK AI mode.');
}

// Schema for Chat Response
const chatResponseSchema = {
  type: "OBJECT",
  properties: {
    text: { type: "STRING", description: "The written response text displayed to the user." },
    tts: { type: "STRING", description: "A highly concise, clear audio alternative text optimized for text-to-speech." },
    stressDetected: { type: "BOOLEAN", description: "Set to true if user message exhibits stress, panic, or confusion." },
    languageDetection: {
      type: "OBJECT",
      properties: {
        detectedLanguage: { type: "STRING", description: "ISO 639-1 code of the user's input language (e.g. 'es', 'fr', 'en')." },
        languageConfidence: { type: "NUMBER", description: "Confidence score between 0.0 and 1.0." },
        languageName: { type: "STRING", description: "Full name of the language (e.g. 'Spanish', 'French', 'English')." }
      },
      required: ["detectedLanguage", "languageConfidence", "languageName"]
    },
    alerts: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "Any urgent stadium, match, weather, or queue warnings relevant to the user context."
    },
    routingRecommendation: {
      type: "OBJECT",
      properties: {
        origin: { type: "STRING" },
        destination: { type: "STRING" },
        steps: {
          type: "ARRAY",
          items: { type: "STRING" }
        },
        accessibleRouteAvailable: { type: "BOOLEAN" }
      },
      required: ["origin", "destination", "steps", "accessibleRouteAvailable"]
    },
    uiAdjustments: {
      type: "OBJECT",
      properties: {
        fontSizeMultiplier: { type: "NUMBER", description: "Recommended multiplier (e.g. 1.0, 1.2, 1.4) if user expresses visual difficulty." },
        highContrast: { type: "BOOLEAN" },
        simpleLanguage: { type: "BOOLEAN" }
      },
      required: ["fontSizeMultiplier", "highContrast", "simpleLanguage"]
    }
  },
  required: ["text", "tts", "stressDetected", "languageDetection", "alerts", "routingRecommendation", "uiAdjustments"]
};

// Schema for Vision Response
const visionResponseSchema = {
  type: "OBJECT",
  properties: {
    originalText: { 
      type: "STRING", 
      nullable: true,
      description: "The original extracted text from the sign in its original language, or null if no readable text is present." 
    },
    translatedText: { 
      type: "STRING", 
      nullable: true,
      description: "Translation of the extracted text into the user's preferred language, or null if no readable text is present." 
    },
    detectedLanguage: { 
      type: "STRING", 
      nullable: true,
      description: "ISO 639-1 code of the detected text language (e.g. 'es', 'fr', 'en'), or null if no text exists." 
    },
    detectedSignType: { 
      type: "STRING", 
      description: "Type of sign (e.g., restroom, gate, exit, medical, food, information, transport, unknown)." 
    },
    confidence: { 
      type: "NUMBER", 
      description: "Confidence score between 0.0 and 1.0 of the analysis." 
    },
    description: { 
      type: "STRING", 
      description: "Detailed description of the landmark, gate, or sign seen (localized in user's preferred language)." 
    },
    navigationInstructions: { 
      type: "STRING", 
      description: "Context-aware routing directions based on the sign seen, current crowd congestion, accessibility rules, and location context (localized)." 
    },
    recommendedAction: { 
      type: "STRING", 
      description: "Recommended immediate action for the user based on context and preferences (localized)." 
    }
  },
  required: ["originalText", "translatedText", "detectedLanguage", "detectedSignType", "confidence", "description", "navigationInstructions", "recommendedAction"]
};

class GeminiService {
  async getGroundedChatResponse(systemInstruction, prompt, userInput = "food", unifiedContext = {}) {
    if (!ai) {
      return this.generateMockChatResponse(userInput, unifiedContext);
    }

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [prompt],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: chatResponseSchema,
          temperature: 0.2
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('[GeminiService] Error calling Grounded Gemini API:', error.message);
      console.warn('[GeminiService] Grounded API failed. Falling back gracefully to mock assistant response.');
      return this.generateMockChatResponse(userInput, unifiedContext);
    }
  }

  async getChatResponse(userInput, unifiedContext, previousMessages = []) {
    if (!ai) {
      return this.generateMockChatResponse(userInput, unifiedContext);
    }

    const systemInstruction = CHAT_SYSTEM_INSTRUCTIONS;
    const prompt = buildChatPrompt(unifiedContext, previousMessages, userInput);

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [prompt],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: chatResponseSchema,
          temperature: 0.2
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('[GeminiService] Error calling Gemini API:', error.message);
      return this.generateMockChatResponse(userInput, unifiedContext);
    }
  }

  async getVisionAnalysis(base64ImageBuffer, mimeType, unifiedContext) {
    if (!ai) {
      throw new Error("Gemini AI Client is not initialized. Please verify your GEMINI_API_KEY.");
    }

    const systemInstruction = VISION_SYSTEM_INSTRUCTIONS;
    const prompt = buildVisionPrompt(unifiedContext);

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            inlineData: {
              data: base64ImageBuffer.toString('base64'),
              mimeType: mimeType
            }
          },
          prompt
        ],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: visionResponseSchema,
          temperature: 0.1
        }
      });

      return JSON.parse(response.text);
    } catch (error) {
      console.error('[GeminiService] Error in Gemini Vision API:', error.message);
      throw error;
    }
  }

  // MOCK FALLBACKS
  generateMockChatResponse(userInput, context) {
    const inputLower = userInput.toLowerCase();
    const isWheelchair = context?.accessibility?.wheelchairRequired || false;
    const isAzteca = context?.stadium?.id === 'azteca';
    
    let text = "Welcome to Aura, your ambient match assistant. How can I help you navigate today?";
    let tts = "Welcome to Aura. How can I help you today?";
    let steps = [];
    let destination = "Main concourse";
    let alerts = [];
    let stressDetected = false;

    const isSpanish = isAzteca || 
                     inputLower.includes('baño') || 
                     inputLower.includes('bano') || 
                     inputLower.includes('salida') || 
                     inputLower.includes('hola') || 
                     inputLower.includes('donde') ||
                     inputLower.includes('esta');

    // Detect stress
    if (inputLower.includes('lost') || inputLower.includes('emergency') || inputLower.includes('hurt') || inputLower.includes('panic') || inputLower.includes('crowded')) {
      stressDetected = true;
      alerts.push("Stay calm. Security stewards and medical staff are distributed at every section.");
    }

    if (inputLower.includes('restroom') || inputLower.includes('toilet') || inputLower.includes('wc') || inputLower.includes('baño') || inputLower.includes('bano')) {
      destination = isWheelchair ? "Accessible Restroom Section 124" : "Restroom Section 124";
      text = isSpanish 
        ? "El baño más cercano con poca fila es el de la Sección 124. Tiene un tiempo de espera aproximado de 3 minutos."
        : `The nearest restrooms are at Section 102 and Section 124. We recommend Section 124 as it has a lower wait time (3 mins) compared to Section 102 (12 mins).`;
      
      tts = isSpanish
        ? "Sanitarios Sección 124. Tiempo de espera de 3 minutos."
        : "Head to Restroom Section 124. The wait time is approximately 3 minutes.";
        
      steps = isWheelchair
        ? [
            "Turn left from your current section.",
            "Take the ramp down towards the lower level.",
            "Accessible restrooms are located on the left near the guest services desk."
          ]
        : [
            "Walk down the corridor to your right.",
            "The restrooms are located past the concession stands."
          ];
    } else if (inputLower.includes('exit') || inputLower.includes('leave') || inputLower.includes('salida')) {
      destination = isWheelchair ? "Gate D (Accessible Exit)" : "Gate D (Bud Light Gate)";
      text = isSpanish
        ? "Para una salida segura y rápida, diríjase a la Puerta D. Las puertas B y C están congestionadas."
        : "We recommend exiting through Gate D. Gate B and C are currently heavily congested due to outbound foot traffic.";
      tts = isSpanish
        ? "Diríjase a la Puerta D para salir."
        : "Exit via Gate D. Gates B and C are congested.";
      steps = [
        "Follow the green exit indicators towards the main concourse.",
        isWheelchair ? "Use the elevator or the south ramp to reach Gate D." : "Use the primary stairwell to level 1 and head straight to Gate D."
      ];
    } else if (inputLower.includes('food') || inputLower.includes('eat') || inputLower.includes('taco') || inputLower.includes('burger')) {
      destination = "Concession Area";
      text = isSpanish 
        ? "Le recomendamos Burger Grill en la Sección 118, con un tiempo de espera de 4 minutos."
        : "You can find Taco Stand Section 105 (10-minute wait) or Burger Grill Section 118 (4-minute wait). We suggest Burger Grill Section 118 for faster service.";
      tts = isSpanish
        ? "Burger Grill Sección 118 tiene 4 minutos de espera."
        : "Burger Grill Section 118 has a four minute wait time.";
      steps = [
        "Head straight towards Section 118.",
        "The food counter is opposite the stadium merchandise store."
      ];
    }

    return {
      text,
      tts,
      stressDetected,
      languageDetection: {
        detectedLanguage: isSpanish ? "es" : "en",
        languageConfidence: 0.98,
        languageName: isSpanish ? "Spanish" : "English"
      },
      alerts,
      routingRecommendation: {
        origin: context?.location?.name || "Current Section",
        destination,
        steps,
        accessibleRouteAvailable: isWheelchair
      },
      uiAdjustments: {
        fontSizeMultiplier: stressDetected ? 1.2 : 1.0,
        highContrast: false,
        simpleLanguage: stressDetected
      }
    };
  }

}

export const geminiService = new GeminiService();
export default geminiService;

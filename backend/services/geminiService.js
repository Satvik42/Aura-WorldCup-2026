import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { 
  CHAT_SYSTEM_INSTRUCTIONS, 
  VISION_SYSTEM_INSTRUCTIONS, 
  buildChatPrompt, 
  buildVisionPrompt 
} from './promptBuilder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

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

    const modelsToTry = [
      process.env.GEMINI_MODEL || 'gemini-1.5-flash',
      'gemini-2.5-flash'
    ];

    let lastError = null;
    for (const model of modelsToTry) {
      try {
        console.log(`[GeminiService] Attempting chat content generation with model: ${model}`);
        const response = await ai.models.generateContent({
          model,
          contents: [prompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: chatResponseSchema,
            temperature: 0.2
          }
        });
        console.log(`[GeminiService] Successfully generated chat content using model: ${model}`);
        return JSON.parse(response.text);
      } catch (error) {
        lastError = error;
        const msg = error.message || '';
        if (!msg.includes('not found') && !msg.includes('404') && !msg.includes('supported for generateContent')) {
          break;
        }
        console.warn(`[GeminiService] Model ${model} is not supported or not found. Trying next fallback...`);
      }
    }

    console.error('[GeminiService] Error calling Grounded Gemini API:', lastError.message);
    console.warn('[GeminiService] Grounded API failed. Falling back gracefully to mock assistant response.');
    return this.generateMockChatResponse(userInput, unifiedContext);
  }

  async getChatResponse(userInput, unifiedContext, previousMessages = []) {
    if (!ai) {
      return this.generateMockChatResponse(userInput, unifiedContext);
    }

    const { systemInstruction, prompt } = buildChatPrompt(unifiedContext, previousMessages, userInput);

    const modelsToTry = [
      process.env.GEMINI_MODEL || 'gemini-1.5-flash',
      'gemini-2.5-flash'
    ];

    let lastError = null;
    for (const model of modelsToTry) {
      try {
        console.log(`[GeminiService] Attempting chat content generation with model: ${model}`);
        const response = await ai.models.generateContent({
          model,
          contents: [prompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: chatResponseSchema,
            temperature: 0.2
          }
        });
        console.log(`[GeminiService] Successfully generated chat content using model: ${model}`);
        return JSON.parse(response.text);
      } catch (error) {
        lastError = error;
        const msg = error.message || '';
        if (!msg.includes('not found') && !msg.includes('404') && !msg.includes('supported for generateContent')) {
          break;
        }
        console.warn(`[GeminiService] Model ${model} is not supported or not found in getChatResponse. Trying next fallback...`);
      }
    }

    console.error('[GeminiService] Error calling Gemini API in getChatResponse:', lastError.message);
    return this.generateMockChatResponse(userInput, unifiedContext);
  }

  async getVisionAnalysis(base64ImageBuffer, mimeType, unifiedContext) {
    if (!ai) {
      return this.generateMockVisionResponse(unifiedContext);
    }

    const systemInstruction = VISION_SYSTEM_INSTRUCTIONS;
    const prompt = buildVisionPrompt(unifiedContext);

    const modelsToTry = [
      process.env.GEMINI_MODEL || 'gemini-1.5-flash',
      'gemini-2.5-flash'
    ];

    let lastError = null;
    for (const model of modelsToTry) {
      try {
        console.log(`[GeminiService] Attempting vision content generation with model: ${model}`);
        const response = await ai.models.generateContent({
          model,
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
        console.log(`[GeminiService] Successfully generated vision content using model: ${model}`);
        return JSON.parse(response.text);
      } catch (error) {
        lastError = error;
        const msg = error.message || '';
        if (!msg.includes('not found') && !msg.includes('404') && !msg.includes('supported for generateContent')) {
          break;
        }
        console.warn(`[GeminiService] Model ${model} is not supported or not found for vision. Trying next fallback...`);
      }
    }

    console.error('[GeminiService] Error in Gemini Vision API:', lastError.message);
    console.warn('[GeminiService] Vision API failed. Falling back gracefully to mock vision response.');
    return this.generateMockVisionResponse(unifiedContext);
  }

  // MOCK FALLBACKS
  generateMockChatResponse(userInput, context) {
    const inputLower = userInput.toLowerCase();
    const isWheelchair = context?.accessibility?.wheelchairRequired || false;
    const isAzteca = context?.stadium?.id === 'azteca';
    
    let text = "";
    let tts = "";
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
                     inputLower.includes('esta') ||
                     inputLower.includes('reglamento') ||
                     inputLower.includes('reglas');

    // Detect stress
    if (inputLower.includes('lost') || inputLower.includes('emergency') || inputLower.includes('hurt') || inputLower.includes('panic') || inputLower.includes('crowded')) {
      stressDetected = true;
      alerts.push("Stay calm. Security stewards and medical staff are distributed at every section.");
    }

    // Identify greeting / small talk
    const isGreeting = inputLower.includes('hi') || inputLower.includes('hello') || inputLower.includes('hola') || inputLower.includes('hey') || inputLower.includes('welcome') || inputLower.includes('greet');

    if (isGreeting) {
      text = isSpanish 
        ? "¡Bienvenido a Aura! Soy tu asistente de estadio inteligente. ¿En qué te puedo ayudar hoy?"
        : "Welcome to Aura, your ambient match assistant. How can I help you navigate today?";
      tts = isSpanish
        ? "Bienvenido a Aura. ¿Cómo te puedo ayudar hoy?"
        : "Welcome to Aura. How can I help you today?";
    } else if (inputLower.includes('rule') && (inputLower.includes('stadium') || inputLower.includes('regulation') || inputLower.includes('bag') || inputLower.includes('prohibited'))) {
      text = isSpanish
        ? "Reglamento del Estadio: Solo se permiten bolsos transparentes de tamaño estándar. Artículos prohibidos incluyen cámaras profesionales, laptops y envases de plástico."
        : "Verified stadium rules specify: Only clear bags smaller than 12x6x12 inches are permitted. Prohibited items include professional cameras, laptops, and outside food/beverages.";
      tts = isSpanish
        ? "Reglamento del estadio: solo bolsos transparentes."
        : "Stadium rules specify clear bags only. Laptops are prohibited.";
    } else if (inputLower.includes('offside')) {
      text = "General Information: The offside rule in football states that a player is in an offside position if they are nearer to the opponent's goal line than both the ball and the second-last opponent when the ball is played to them.";
      tts = "Offside is when a player is nearer to the goal line than the second-last opponent.";
    } else if (inputLower.includes('substitution')) {
      text = "General Information: In FIFA matches, teams can make up to five substitutions during a match, within a maximum of three stoppages, excluding half-time.";
      tts = "Teams can make up to five substitutions in three windows.";
    } else if (inputLower.includes('prohibited') && inputLower.includes('item')) {
      text = "General Information: Prohibited items inside FIFA World Cup stadiums include professional recording devices, large banners, pyrotechnics, weapons, and food containers.";
      tts = "Recording devices, banners, and weapons are prohibited.";
    } else if (inputLower.includes('brazil')) {
      text = "General Information: Brazil is the most successful national team in the history of the FIFA World Cup, having won the tournament five times (1958, 1962, 1970, 1994, 2002).";
      tts = "Brazil has won the World Cup three times.";
    } else if (inputLower.includes('var')) {
      text = "General Information: Video Assistant Referee (VAR) is a system that reviews decisions made by the head referee using video footage and a headset for communication.";
      tts = "VAR reviews head referee decisions using video replays.";
    } else if (inputLower.includes('restroom') || inputLower.includes('toilet') || inputLower.includes('wc') || inputLower.includes('baño') || inputLower.includes('bano')) {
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
    } else {
      // Default natural GenAI mock fallback
      text = `General Information: I received your request about "${userInput}". As a context-aware assistant, I can help you with stadium guidelines, rules, restrooms, matches, food concessions, and transport options.`;
      tts = `I received your request about ${userInput}.`;
    }

    return {
      _isMock: true,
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

  generateMockVisionResponse(context) {
    const isSpanish = context?.languageContext?.preferredLanguage === 'es' || context?.deviceLanguage === 'es';
    return {
      originalText: "Gate A - Verizon Entrance",
      translatedText: isSpanish ? "Puerta A - Entrada Verizon" : "Gate A - Verizon Entrance",
      detectedLanguage: "en",
      detectedSignType: "gate",
      confidence: 0.95,
      description: isSpanish 
        ? "Una señalización grande de la puerta del estadio arriba."
        : "A large stadium gate overhead signage.",
      navigationInstructions: isSpanish
        ? "Diríjase recto por el concón principal."
        : "Proceed straight through the main concourse.",
      recommendedAction: isSpanish
        ? "Tenga su boleto listo para escanear."
        : "Have your ticket ready for scanning."
    };
  }

}

export const geminiService = new GeminiService();
export default geminiService;

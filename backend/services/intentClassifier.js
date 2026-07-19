import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();
const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-3-flash';

let ai = null;
if (apiKey) {
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (error) {
    console.error('[IntentClassifier] Error initializing GoogleGenAI:', error.message);
  }
}

const intentSchema = {
  type: "OBJECT",
  properties: {
    intent: {
      type: "STRING",
      description: "One of the following intents: Navigation, Crowd Information, Food, Transport, Accessibility, Medical, Emergency, Weather, Match Information, Ticketing, Translation, Vision, General FIFA Knowledge, Travel Assistance, Planning, Small Talk, General Conversation."
    },
    confidence: { type: "NUMBER", description: "Confidence score between 0.0 and 1.0." },
    stadiumId: { type: "STRING", nullable: true, description: "Mentioned stadium ID if any ('metlife', 'azteca') or null." },
    queryKeywords: { type: "ARRAY", items: { type: "STRING" }, description: "Specific search terms or keywords relevant for database queries if any." }
  },
  required: ["intent", "confidence", "stadiumId", "queryKeywords"]
};

/**
 * Classifies user intent, mentioned stadium, and keywords.
 * @param {string} text 
 * @returns {Promise<{intent: string, confidence: number, stadiumId: string|null, queryKeywords: string[]}>}
 */
export async function classifyIntent(text) {
  if (!ai || !text || text.trim() === '') {
    return {
      intent: 'General Conversation',
      confidence: 1.0,
      stadiumId: null,
      queryKeywords: []
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Analyze the user's message and classify its intent.
Message: "${text}"

Conform exactly to the following JSON schema. Select the closest matching intent name exactly.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: intentSchema,
        temperature: 0.1
      }
    });

    const result = JSON.parse(response.text.trim());
    return {
      intent: result.intent || 'General Conversation',
      confidence: typeof result.confidence === 'number' ? result.confidence : 0.9,
      stadiumId: result.stadiumId || null,
      queryKeywords: result.queryKeywords || []
    };
  } catch (error) {
    console.error('[IntentClassifier] Error in Gemini Intent Classification API:', error.message);
    
    // Graceful fallback heuristics for offline mode or 404 NOT_FOUND errors
    const lowerText = text.toLowerCase();
    let intent = 'General Conversation';
    let queryKeywords = [];
    
    if (lowerText.includes('restroom') || lowerText.includes('bathroom') || lowerText.includes('baño') || lowerText.includes('toilet') || lowerText.includes('wc')) {
      intent = 'Food';
      queryKeywords = ['restroom'];
    } else if (lowerText.includes('exit') || lowerText.includes('leave') || lowerText.includes('salida') || lowerText.includes('gate') || lowerText.includes('puerta')) {
      intent = 'Navigation';
      queryKeywords = ['gate'];
    } else if (lowerText.includes('food') || lowerText.includes('eat') || lowerText.includes('taco') || lowerText.includes('burger') || lowerText.includes('comida')) {
      intent = 'Food';
      queryKeywords = ['food'];
    } else if (lowerText.includes('weather') || lowerText.includes('rain') || lowerText.includes('temp') || lowerText.includes('clima')) {
      intent = 'Weather';
    } else if (lowerText.includes('wheelchair') || lowerText.includes('accessible') || lowerText.includes('ramp') || lowerText.includes('lift')) {
      intent = 'Accessibility';
    } else if (lowerText.includes('train') || lowerText.includes('bus') || lowerText.includes('transit') || lowerText.includes('uber') || lowerText.includes('taxi')) {
      intent = 'Transport';
    }

    return {
      intent,
      confidence: 0.5,
      stadiumId: lowerText.includes('azteca') ? 'azteca' : (lowerText.includes('metlife') ? 'metlife' : null),
      queryKeywords
    };
  }
}

export default classifyIntent;

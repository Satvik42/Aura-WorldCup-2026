import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-3-flash';

let ai = null;
if (apiKey) {
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (error) {
    console.error('[LanguageDetectionService] Error initializing GoogleGenAI:', error.message);
  }
}

/**
 * Robustly detects language from text input using Gemini
 * @param {string} text 
 * @returns {Promise<{detectedLanguage: string, languageConfidence: number, languageName: string}>}
 */
export async function detectLanguage(text) {
  if (!ai || !text || text.trim() === '') {
    return {
      detectedLanguage: 'en',
      languageConfidence: 1.0,
      languageName: 'English'
    };
  }

  const modelsToTry = [
    process.env.GEMINI_MODEL || 'gemini-3-flash',
    'gemini-2.5-flash',
    'gemini-1.5-flash'
  ];

  let lastError = null;
  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Identify the language used in this text. Be accurate:
Text: "${text}"

Conform exactly to the following JSON schema:
{
  "detectedLanguage": "ISO 639-1 code (e.g. 'es', 'fr', 'en')",
  "languageConfidence": 0.95,
  "languageName": "English name of the language (e.g. 'Spanish', 'French', 'English')"
}`,
        config: {
          responseMimeType: "application/json",
          temperature: 0.1
        }
      });

      const result = JSON.parse(response.text.trim());
      return {
        detectedLanguage: result.detectedLanguage || 'en',
        languageConfidence: typeof result.languageConfidence === 'number' ? result.languageConfidence : 0.95,
        languageName: result.languageName || 'English'
      };
    } catch (error) {
      lastError = error;
      const msg = error.message || '';
      if (!msg.includes('not found') && !msg.includes('404') && !msg.includes('supported for generateContent')) {
        break;
      }
      console.warn(`[LanguageDetectionService] Model ${model} is not supported or not found. Trying next fallback...`);
    }
  }

  console.error('[LanguageDetectionService] Error in Gemini Language Detection API:', lastError.message);
  return {
    detectedLanguage: 'en',
    languageConfidence: 0.5,
    languageName: 'English'
  };
}

export default detectLanguage;

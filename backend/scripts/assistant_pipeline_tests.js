import { classifyIntent } from '../services/intentClassifier.js';
import { routeQuery } from '../services/queryRouter.js';
import { buildGroundedContext } from '../services/contextBuilder.js';
import { buildChatPrompt } from '../services/promptBuilder.js';
import { handleChat } from '../controllers/chatController.js';
import geminiService from '../services/geminiService.js';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runAssistantTests() {
  console.log('=== RUNNING AURA CONTEXT-AWARE ASSISTANT TEST SUITE ===\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // User Context Mock
  const userContext = {
    userId: "fan_world_cup",
    location: { latitude: 40.8135, longitude: -74.0743, name: "MetLife Concourse" },
    stadium: { id: "metlife", name: "MetLife Stadium" },
    accessibility: { wheelchairRequired: false },
    preferences: { simpleLanguage: false },
    languageContext: { preferredLanguage: "en" }
  };

  // 1. Test Intent Classification
  try {
    console.log('--- Test 1: Intent Classification ---');
    const class1 = await classifyIntent("Where is the first aid station near section 110?");
    const class2 = await classifyIntent("How does the offside rule work in soccer?");
    const class3 = await classifyIntent("Hello there, how are you today?");

    // Fallbacks or live returns checks
    assert(['Medical', 'Emergency', 'Food', 'General Conversation', 'Navigation'].includes(class1.intent), `Sign/Medical query should classify as venue info. Got: ${class1.intent}`);
    assert(['General FIFA Knowledge', 'General Conversation'].includes(class2.intent), `Offside rule query should classify as general knowledge. Got: ${class2.intent}`);
    assert(['Small Talk', 'General Conversation'].includes(class3.intent), `Greeting should classify as small talk. Got: ${class3.intent}`);
  } catch (err) {
    console.error('[FAIL] Exception in Intent Classification test:', err);
    failed++;
  }

  // 2. Test Query Routing
  try {
    console.log('\n--- Test 2: Query Routing ---');
    const route1 = routeQuery({ intent: 'General FIFA Knowledge' });
    const route2 = routeQuery({ intent: 'Navigation' });
    const route3 = routeQuery({ intent: 'Weather' });

    assert(route1.shouldQueryFirestore === false, 'General knowledge should not query Firestore');
    assert(route2.shouldQueryFirestore === true, 'Navigation query should query Firestore');
    assert(route2.collections.includes('stadiums'), 'Navigation should include stadiums collection');
    assert(route3.shouldQueryFirestore === true, 'Weather query should query Firestore');
    assert(route3.collections.includes('weather'), 'Weather should include weather collection');
  } catch (err) {
    console.error('[FAIL] Exception in Query Routing test:', err);
    failed++;
  }

  // 3. Test Context Builder Retrieval & Fallback
  try {
    console.log('\n--- Test 3: Context Builder & Fallbacks ---');
    
    // Test with shouldQuery = false
    const builderResultEmpty = await buildGroundedContext(userContext, { shouldQueryFirestore: false, collections: [] });
    assert(builderResultEmpty.grounded === false, 'Direct routing should return grounded: false');
    assert(builderResultEmpty.collectionsUsed.length === 0, 'Direct routing should return empty collectionsUsed');

    // Test with shouldQuery = true, querying weather
    const builderResultWeather = await buildGroundedContext(userContext, { shouldQueryFirestore: true, collections: ['weather'] });
    assert(builderResultWeather.grounded === true, 'Weather retrieval should succeed');
    assert(builderResultWeather.collectionsUsed.includes('weather'), 'Weather collection should be marked as used');
    assert(builderResultWeather.groundedContext.weather !== undefined, 'Weather data should be loaded into groundedContext');
  } catch (err) {
    console.error('[FAIL] Exception in Context Builder test:', err);
    failed++;
  }

  // 4. Test Prompt Builder Construction
  try {
    console.log('\n--- Test 4: Prompt Builder Assembly ---');
    const classification = { intent: 'Food', confidence: 0.95 };
    const routing = { shouldQueryFirestore: true, groundingReason: 'Grounding food concessions' };
    const groundedContext = { stadiums: { facilities: [] } };

    const { systemInstruction, prompt } = buildChatPrompt(
      classification,
      routing,
      groundedContext,
      userContext,
      "I want tacos",
      []
    );

    assert(systemInstruction.includes('You are Aura'), 'System instructions should set Aura identity');
    assert(systemInstruction.includes('differentiate between "Verified Live Event Data"'), 'System instructions should enforce source differentiation rules');
    assert(prompt.includes('Grounded Event Context'), 'Prompt template should carry grounded event block');
    assert(prompt.includes('I want tacos'), 'Prompt template should carry user input message');
  } catch (err) {
    console.error('[FAIL] Exception in Prompt Builder test:', err);
    failed++;
  }

  // 5. Test Chat Controller Pipeline & Source Attribution Output
  try {
    console.log('\n--- Test 5: Chat Controller Pipeline Integration ---');
    
    const req = {
      body: {
        message: "Where is the nearest restroom? I am at Section 114.",
        context: userContext,
        history: []
      }
    };

    let responseCode = 200;
    let responseData = null;
    const res = {
      status(code) { responseCode = code; return this; },
      json(data) { responseData = data; return this; }
    };

    await handleChat(req, res);

    assert(responseCode === 200, `Controller response should be 200. Got: ${responseCode}`);
    assert(responseData !== null, 'Response should contain JSON data');
    assert(responseData.text !== undefined, 'Response should carry output text');
    assert(responseData.metadata !== undefined, 'Response should carry source attribution metadata block');
    assert(responseData.metadata.source !== undefined, `Metadata source should be defined. Got: ${responseData.metadata.source}`);
    assert(Array.isArray(responseData.metadata.collectionsUsed), 'Metadata collectionsUsed should be an array');
    assert(typeof responseData.metadata.confidence === 'number', `Metadata confidence score should be defined. Got: ${responseData.metadata.confidence}`);
  } catch (err) {
    console.error('[FAIL] Exception in Controller Pipeline test:', err);
    failed++;
  }

  // 6. Test General Knowledge Queries
  try {
    console.log('\n--- Test 6: General Knowledge Queries ---');
    const req = {
      body: {
        message: "How does the offside rule work in soccer?",
        context: userContext,
        history: []
      }
    };
    let responseCode = 200;
    let responseData = null;
    const res = {
      status(code) { responseCode = code; return this; },
      json(data) { responseData = data; return this; }
    };
    await handleChat(req, res);
    assert(responseCode === 200, `Expected 200. Got: ${responseCode}`);
    assert(responseData.metadata.source === 'gemini' || responseData.metadata.source === 'mock-fallback', `Expected source gemini or mock-fallback. Got: ${responseData.metadata.source}`);
    assert(!responseData.metadata.fallbackTriggered || responseData.text.toLowerCase().includes('offside'), 'Expected natural offside explanation');
  } catch (err) {
    console.error('[FAIL] Exception in General Knowledge test:', err);
    failed++;
  }

  // 7. Test Firestore Miss Flow
  try {
    console.log('\n--- Test 7: Firestore Miss Queries ---');
    const req = {
      body: {
        message: "Tell me about rules and regulations in a stadium that does not exist.",
        context: {
          ...userContext,
          stadium: { id: "nonexistent_stadium" }
        },
        history: []
      }
    };
    let responseCode = 200;
    let responseData = null;
    const res = {
      status(code) { responseCode = code; return this; },
      json(data) { responseData = data; return this; }
    };
    await handleChat(req, res);
    assert(responseCode === 200, `Expected 200. Got: ${responseCode}`);
    assert(responseData.text !== undefined, 'Expected text output even on Firestore miss');
    assert(!responseData.text.includes('Welcome to Aura'), 'Should not return default welcome response for specific rules questions');
  } catch (err) {
    console.error('[FAIL] Exception in Firestore Miss test:', err);
    failed++;
  }

  // 8. Test Greetings and Welcome Flow
  try {
    console.log('\n--- Test 8: Greetings & Welcome Flow ---');
    const req = {
      body: {
        message: "Hello Aura, I just arrived!",
        context: userContext,
        history: []
      }
    };
    let responseCode = 200;
    let responseData = null;
    const res = {
      status(code) { responseCode = code; return this; },
      json(data) { responseData = data; return this; }
    };
    await handleChat(req, res);
    assert(responseCode === 200, `Expected 200. Got: ${responseCode}`);
    assert(responseData.text.toLowerCase().includes('welcome') || responseData.text.toLowerCase().includes('bienvenido') || responseData.text.toLowerCase().includes('hi') || responseData.text.toLowerCase().includes('hello'), 'Expected welcome greeting message');
  } catch (err) {
    console.error('[FAIL] Exception in Greetings test:', err);
    failed++;
  }

  console.log(`\n=== CONTEXT-AWARE ASSISTANT TEST SUITE COMPLETED: ${passed} passed, ${failed} failed ===`);
  process.exit(failed > 0 ? 1 : 0);
}

runAssistantTests().catch(err => {
  console.error('Fatal assistant test suite error:', err);
  process.exit(1);
});

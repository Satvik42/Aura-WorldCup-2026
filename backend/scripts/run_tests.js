/**
 * Aura REST APIs programmatic verification test suite.
 * Zero-dependency integration testing tool.
 */

import { spawn } from 'child_process';
import http from 'http';

const PORT = 8999;
let serverProcess = null;

async function runTests() {
  console.log('\n==================================================');
  console.log('       Aura REST APIs Integration Test Suite      ');
  console.log('==================================================\n');

  try {
    // 1. Programmatically start server
    await startTestServer();
    console.log('[TestRunner] Express test server started successfully.\n');

    // 2. Execute test cases
    await testHealthCheck();
    await testMatchesEndpoint();
    await testContextBuilder();
    const context = await fetchContextObject();
    await testChatEndpoint(context);
    await testNavigationEndpoint(context);
    await testVisionEndpoint(context);

    console.log('\n==================================================');
    console.log('✅ ALL TEST CASES COMPLETED SUCCESSFULLY!');
    console.log('==================================================\n');
    cleanup(0);
  } catch (error) {
    console.error('\n❌ TEST SUITE FAILURE:', error.message);
    console.error('==================================================\n');
    cleanup(1);
  }
}

function startTestServer() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn('node', ['index.js'], {
      env: { ...process.env, PORT: PORT.toString(), NODE_ENV: 'test' }
    });

    serverProcess.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Active on port') || output.includes('running')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (data) => {
      console.error('[Server Error output]:', data.toString());
    });

    serverProcess.on('error', (err) => {
      reject(new Error(`Failed to start test server: ${err.message}`));
    });

    // Timeout if server doesn't start in 5 seconds
    setTimeout(() => {
      reject(new Error('Test server startup timed out (5s)'));
    }, 5000);
  });
}

function cleanup(exitCode) {
  if (serverProcess) {
    console.log('[TestRunner] Shutting down Express server process.');
    serverProcess.kill('SIGTERM');
  }
  process.exit(exitCode);
}

/* ==========================================================================
   REST Endpoints Testing Utilities
   ========================================================================== */
function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : '';
    
    const options = {
      hostname: 'localhost',
      port: PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(dataString)
      }
    };

    const req = http.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => responseBody += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseBody);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, raw: responseBody });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (body) req.write(dataString);
    req.end();
  });
}

async function testHealthCheck() {
  console.log('[Test] GET / - Testing Server Health & Operational Status');
  const res = await makeRequest('GET', '/');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.data.status === 'operational', `Expected status operational, got ${res.data.status}`);
  console.log('   ↳ SUCCESS: Health status operational.\n');
}

async function testMatchesEndpoint() {
  console.log('[Test] GET /api/match - Listing Match Schedule');
  const res = await makeRequest('GET', '/api/match');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(Array.isArray(res.data), 'Expected array response');
  assert(res.data.length > 0, 'Expected matches list not to be empty');
  console.log(`   ↳ SUCCESS: Found ${res.data.length} matches.\n`);
}

async function testContextBuilder() {
  console.log('[Test] POST /api/context - Building Unified Context Object');
  const payload = {
    userId: "test_user_123",
    location: { latitude: 40.8135, longitude: -74.0743 },
    deviceLanguage: "es"
  };
  const res = await makeRequest('POST', '/api/context', payload);
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.data.stadium !== null, 'Expected resolved stadium not to be null');
  assert(res.data.stadium.id === 'metlife', `Expected MetLife stadium, got ${res.data.stadium.id}`);
  assert(res.data.deviceLanguage === 'es', 'Expected deviceLanguage es');
  console.log('   ↳ SUCCESS: Unified Context Object created.\n');
}

async function fetchContextObject() {
  const payload = {
    userId: "test_user_123",
    location: { latitude: 40.8135, longitude: -74.0743 }
  };
  const res = await makeRequest('POST', '/api/context', payload);
  return res.data;
}

async function testChatEndpoint(context) {
  console.log('[Test] POST /api/chat - Testing Chat Reasoning Schema');
  const payload = {
    message: "Find closest restroom, wheelchair access needed",
    context: context,
    history: []
  };
  const res = await makeRequest('POST', '/api/chat', payload);
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  
  // Validate AI Response schema shapes
  const data = res.data;
  assert(typeof data.text === 'string', 'Expected text response');
  assert(typeof data.tts === 'string', 'Expected TTS audio response');
  assert(typeof data.stressDetected === 'boolean', 'Expected stressDetected boolean');
  assert(Array.isArray(data.alerts), 'Expected alerts array');
  assert(data.routingRecommendation !== undefined, 'Expected routingRecommendation object');
  assert(Array.isArray(data.routingRecommendation.steps), 'Expected routing steps array');
  
  console.log('   ↳ SUCCESS: Chat response matches required JSON schema.');
  console.log(`      Text: "${data.text.substring(0, 60)}..."`);
  console.log(`      TTS: "${data.tts}"\n`);
}

async function testNavigationEndpoint(context) {
  console.log('[Test] POST /api/navigation - Testing Routing Directions');
  const payload = {
    origin: "Section 114",
    destination: "Restroom",
    context: context
  };
  const res = await makeRequest('POST', '/api/navigation', payload);
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(Array.isArray(res.data.steps), 'Expected routing directions array');
  assert(res.data.steps.length > 0, 'Expected steps to exist');
  console.log('   ↳ SUCCESS: Navigation directions computed successfully.\n');
}

async function testVisionEndpoint(context) {
  console.log('[Test] POST /api/vision - Testing Multimodal Signage parsing');
  // Minimal blank base64 transparent PNG
  const dummyBase64Image = "data:image/png;base64,iVBOR0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const payload = {
    image: dummyBase64Image,
    context: context
  };
  const res = await makeRequest('POST', '/api/vision', payload);
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(typeof res.data.translatedText === 'string', 'Expected translation string');
  assert(typeof res.data.description === 'string', 'Expected explanation description');
  assert(res.data.detectedSignType !== undefined, 'Expected detectedSignType classification');
  console.log('   ↳ SUCCESS: Vision analysis successfully executed.\n');
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Execute
runTests();

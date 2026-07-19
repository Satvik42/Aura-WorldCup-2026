/**
 * Aura - Ambient Universal Routing Assistant
 * Core Frontend Application Script (ES6 Module)
 */

import { localizationService } from './services/localizationService.js';

// Configure API base URL for Render service (e.g. 'https://aura-backend.onrender.com').
// Leave as empty string to default to relative paths when served statically by the backend.
const API_BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:8080'
  : 'https://aura-backend-hkzp.onrender.com';


// Global State
let userContext = null;
let lastNavRequest = null; // Stores {origin, destination} for re-fetching on language change
let speechConfig = {
  recognition: null,
  isRecording: false,
  synth: window.speechSynthesis
};

const DEFAULT_PREFERENCES = {
  simpleLanguage: false,
  reducedMotion: false,
  highContrast: false,
  fontSizeMultiplier: 1.0,
  wheelchairRequired: false
};

// Initial User Telemetry Coordinates
let userLocation = {
  latitude: 40.8135, // Default MetLife Stadium
  longitude: -74.0743
};

document.addEventListener('DOMContentLoaded', async () => {
  await localizationService.init();
  initPWA();
  initNavigation();
  initLocation();
  initAccessibility();
  initChat();
  initDirections();
  initCamera();
  initMultilingualSupport();
  
  // Perform initial context fetch
  syncUserContext();
});

/* ==========================================================================
   1. Progressive Web App (PWA) Initialization
   ========================================================================== */
function initPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(reg => console.log('[PWA] ServiceWorker registered successfully:', reg.scope))
        .catch(err => console.error('[PWA] ServiceWorker registration failed:', err));
    });
  }
}

/* ==========================================================================
   2. Screen/Tab Navigation
   ========================================================================== */
function initNavigation() {
  const navButtons = document.querySelectorAll('.nav-button');
  const screens = document.querySelectorAll('.app-screen');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      
      // Update navigation active states
      navButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update screen active states
      screens.forEach(s => s.classList.remove('active'));
      const activeScreen = document.getElementById(targetId);
      if (activeScreen) {
        activeScreen.classList.add('active');
        announceToScreenReader(`Switched to ${btn.getAttribute('aria-label')}`);
        
        // Dynamic camera pause/start handling
        if (targetId !== 'screen-camera') {
          stopCamera();
        }
      }
    });
  });
}

/* ==========================================================================
   3. Location Telemetry Watcher
   ========================================================================== */
function initLocation() {
  if ('geolocation' in navigator) {
    // Attempt high-accuracy lookup once, then fallback to passive watch
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        userLocation.latitude = pos.coords.latitude;
        userLocation.longitude = pos.coords.longitude;
        console.log('[Location] GPS coordinates fetched:', userLocation);
        syncUserContext();
      },
      (err) => {
        console.warn('[Location] GPS lookup error, using stadium default:', err.message);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }
}

/* ==========================================================================
   4. Unified Context Synchronizer
   ========================================================================== */
async function syncUserContext() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: "hackathon_fan_1",
        location: userLocation,
        accessibility: {
          wheelchairRequired: DEFAULT_PREFERENCES.wheelchairRequired
        },
        preferences: DEFAULT_PREFERENCES,
        deviceLanguage: navigator.language || 'en',
        languageContext: {
          preferredLanguage: localizationService.currentLanguage,
          interactionLanguage: interactionLanguage,
          autoDetectBlocked: localizationService.autoDetectBlocked
        }
      })
    });

    if (!response.ok) throw new Error("Context synchronization returned non-200 state");

    userContext = await response.json();
    console.log('[Context] Synchronized Unified Context Object:', userContext);

    // Update Dashboard Elements dynamically
    updateDashboardUI();
  } catch (error) {
    console.error('[Context] Error synchronizing context:', error.message);
  }
}

function updateDashboardUI() {
  if (!userContext) return;

  // 1. Update Match Header
  const matchTeams = document.getElementById('match-teams');
  const matchStadiumDesc = document.getElementById('match-stadium-desc');
  if (userContext.match) {
    matchTeams.textContent = userContext.match.teams;
    if (userContext.stadium) {
      matchStadiumDesc.textContent = `${userContext.stadium.name} • ${userContext.stadium.city}`;
    }
  }

  // 2. Render Active Alerts
  const alertsContainer = document.getElementById('dashboard-alerts');
  alertsContainer.innerHTML = '';
  
  if (userContext.alerts && userContext.alerts.length > 0) {
    userContext.alerts.forEach(alert => {
      const card = document.createElement('article');
      card.className = `alert-card ${alert.severity === 'danger' ? 'danger' : 'warning'}`;
      card.innerHTML = `
        <div class="alert-icon" aria-hidden="true">${alert.severity === 'danger' ? '🚨' : '⚠️'}</div>
        <div>
          <h4 class="alert-title">${alert.title}</h4>
          <p class="alert-desc">${alert.message}</p>
        </div>
      `;
      alertsContainer.appendChild(card);
    });
  } else {
    alertsContainer.innerHTML = `
      <div class="alert-card" style="border-left:5px solid var(--color-secondary);">
        <div class="alert-icon" aria-hidden="true">✅</div>
        <div>
          <h4 class="alert-title">Stadium Status Normal</h4>
          <p class="alert-desc">No congestion delays or weather warnings reported for your gates.</p>
        </div>
      </div>
    `;
  }

  // 3. Render Weather Card
  const weatherText = document.getElementById('weather-text');
  if (userContext.weather) {
    let weatherStr = `${userContext.weather.condition}, ${userContext.weather.tempC}°C.`;
    if (userContext.weather.alerts && userContext.weather.alerts.length > 0) {
      weatherStr += ` Note: ${userContext.weather.alerts[0]}`;
    }
    weatherText.textContent = weatherStr;
  }

  // 4. Update SVG Map Gates representation depending on context levels
  if (userContext.stadium && userContext.stadium.gates) {
    userContext.stadium.gates.forEach(gate => {
      const node = document.getElementById(`node-${gate.id.replace('_', '-')}`);
      if (node) {
        if (gate.status === 'congested') {
          node.setAttribute('fill', 'var(--color-danger)');
        } else if (gate.crowdLevel > 0.5) {
          node.setAttribute('fill', 'var(--color-warning)');
        } else {
          node.setAttribute('fill', 'var(--color-secondary)');
        }
      }
    });
  }
}

/* ==========================================================================
   5. AI Voice & Text Conversation Engine
   ========================================================================== */
function initChat() {
  const inputEl = document.getElementById('chat-text-input');
  const btnSend = document.getElementById('btn-chat-send');
  const btnVoice = document.getElementById('btn-chat-voice');
  const historyEl = document.getElementById('chat-history');
  
  // Set up suggestion chips
  const chips = document.querySelectorAll('.suggestion-chip');
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      inputEl.value = chip.textContent;
      sendChatMessage();
    });
  });

  btnSend.addEventListener('click', sendChatMessage);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChatMessage();
  });

  // Speech Recognition (Speech to Text) Web API setup
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    speechConfig.recognition = new SpeechRecognition();
    speechConfig.recognition.continuous = false;
    speechConfig.recognition.interimResults = false;
    speechConfig.recognition.lang = navigator.language || 'en-US';

    speechConfig.recognition.onstart = () => {
      speechConfig.isRecording = true;
      btnVoice.classList.add('active');
      inputEl.placeholder = "Listening...";
      announceToScreenReader("Microphone recording active. Speak now.");
    };

    speechConfig.recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      inputEl.value = transcript;
    };

    speechConfig.recognition.onerror = (event) => {
      console.error('[SpeechToText] Recognition error:', event.error);
      stopRecording();
    };

    speechConfig.recognition.onend = () => {
      stopRecording();
      if (inputEl.value.trim() !== '') {
        sendChatMessage();
      }
    };

    btnVoice.addEventListener('click', () => {
      if (speechConfig.isRecording) {
        speechConfig.recognition.stop();
      } else {
        inputEl.value = '';
        speechConfig.recognition.start();
      }
    });
  } else {
    btnVoice.style.display = 'none'; // Hide if voice synthesis transcript is not supported
  }

  function stopRecording() {
    speechConfig.isRecording = false;
    btnVoice.classList.remove('active');
    inputEl.placeholder = "Type or ask Aura...";
  }

  async function sendChatMessage() {
    const text = inputEl.value.trim();
    if (text === '') return;

    // Append User Bubble
    appendChatBubble(text, 'user');
    inputEl.value = '';
    
    // Announce loader to Screen Reader
    announceToScreenReader("Aura is reasoning...");

    // Create temporary loading response bubble
    const loadingBubble = appendChatBubble("Let me assess stadium telemetry...", 'assistant');

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          context: userContext,
          history: getChatHistory()
        })
      });

      let data;
      if (!response.ok) {
        try {
          const errorData = await response.json();
          if (errorData && errorData.error) {
            throw new Error(errorData.error);
          }
        } catch (e) {
          if (e.message !== "API failed") {
            throw e;
          }
        }
        throw new Error("API failed");
      }

      data = await response.json();
      
      // Check for language auto-detection recommendations from backend
      if (data.languageDetection) {
        handleLanguageDetection(data.languageDetection);
      }
      
      // Replace loading bubble text
      loadingBubble.textContent = data.text;
      
      // Perform voice feedback if TTS is active
      if (data.tts) {
        speakAudio(data.tts);
      }

      // Handle UI adjustments recommended by AI
      if (data.uiAdjustments) {
        applyAIAdjustments(data.uiAdjustments);
      }

      // Log the trace block on frontend in development mode
      if (data.metadata && data.metadata.trace) {
        console.log('--- AURA CHAT TRACE (FRONTEND DEV) ---');
        console.log('1. Intent detected:', data.metadata.trace.intent, `(${data.metadata.trace.intentConfidence})`);
        console.log('2. Firestore queried?:', data.metadata.trace.firestoreQueried);
        console.log('3. Collections queried:', data.metadata.trace.collectionsQueried);
        console.log('4. Documents retrieved:', data.metadata.trace.collectionsUsed);
        console.log('5. Gemini prompt generated:', data.metadata.trace.prompt);
        console.log('6. Gemini response received:', data.text);
        console.log('7. Frontend rendered response: successfully displayed.');
        console.log('--------------------------------------');
      }

      // If routing recommendation returned, update map visualizer route
      if (data.routingRecommendation && data.routingRecommendation.steps.length > 0) {
        renderNavigationRoute(data.routingRecommendation);
      }
      
    } catch (err) {
      console.error('[Chat] Fetch error:', err);
      const isBackendError = err.message !== "API failed" && err.message !== "Failed to fetch";
      const errorMsg = isBackendError 
        ? `Error: ${err.message}` 
        : (localizationService.getTranslation('chat.error_message') || "I'm having trouble connecting to stadium services. Please verify your connection and try again.");
      loadingBubble.textContent = errorMsg;
    }
  }

  function appendChatBubble(text, sender) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    bubble.textContent = text;
    historyEl.appendChild(bubble);
    historyEl.scrollTop = historyEl.scrollHeight;
    return bubble;
  }

  function getChatHistory() {
    const bubbles = historyEl.querySelectorAll('.chat-bubble');
    const list = [];
    bubbles.forEach(b => {
      list.push({
        role: b.classList.contains('user') ? 'user' : 'model',
        parts: [{ text: b.textContent }]
      });
    });
    return list.slice(-5); // Send only last 5 lines to keep context payload light
  }
}

/* ==========================================================================
   6. Navigation & Directions SVG Visualizer
   ========================================================================== */
function initDirections() {
  const btnDirections = document.getElementById('btn-get-directions');
  const btnRead = document.getElementById('btn-read-steps');

  btnDirections.addEventListener('click', async () => {
    const origin = document.getElementById('nav-origin').value;
    const dest = document.getElementById('nav-destination').value;

    // Store the request so we can re-fetch if language changes
    lastNavRequest = { origin, destination: dest };

    await fetchAndRenderDirections(origin, dest);
  });

  btnRead.addEventListener('click', () => {
    const steps = Array.from(document.querySelectorAll('.route-step-text')).map(el => el.textContent);
    if (steps.length > 0) {
      const preamble = localizationService.getTranslation('navigate.read_aloud_preamble') || 'Here are your directions:';
      speakAudio(preamble + ' ' + steps.join(". "));
    }
  });
}

/**
 * Fetches navigation directions from the backend and renders them.
 * Extracted so it can be called both on button click and on language change.
 */
async function fetchAndRenderDirections(origin, dest) {
  announceToScreenReader(`Calculating optimal path from ${origin} to ${dest}`);

  try {
    const response = await fetch(`${API_BASE_URL}/api/navigation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin,
        destination: dest,
        context: userContext,
        preferredLanguage: localizationService.currentLanguage
      })
    });

    if (!response.ok) throw new Error("Navigation service error");

    const data = await response.json();
    
    // Render directions list
    const container = document.getElementById('route-steps-container');
    const listEl = document.getElementById('route-steps-list');
    
    listEl.innerHTML = '';
    data.steps.forEach((step, idx) => {
      const item = document.createElement('li');
      item.className = 'route-step-item';
      item.innerHTML = `
        <div class="route-step-number" aria-hidden="true">${idx + 1}</div>
        <div class="route-step-text">${step}</div>
      `;
      listEl.appendChild(item);
    });

    container.style.display = 'block';
    
    // Speak instructions out loud for accessibility
    if (data.tts) {
      speakAudio(data.tts);
    }

    // Draw SVG Route Line based on Destination choice
    drawSVGRouteLine(dest);

  } catch (error) {
    console.error('[Navigation] Error fetching directions:', error.message);
  }
}

function drawSVGRouteLine(destination) {
  const pathEl = document.getElementById('svg-route-path');
  if (!pathEl) return;

  // Render mock pathways relative to Gate nodes coordinates inside SVG viewbox (400x280)
  // Pitch Center cx=200 cy=140. Gate A (200, 20). Gate D (80, 140)
  let dAttr = "";
  if (destination.includes("restroom") || destination.includes("Restroom")) {
    // Route from Section 114 (mid bottom ~200, 220) to Restroom 124 (mid left ~110, 140)
    dAttr = "M 200,220 C 180,220 110,180 110,140";
  } else if (destination.includes("Gate D")) {
    // Route from Section 114 (200, 220) to Gate D (80, 140)
    dAttr = "M 200,220 C 150,220 80,180 80,140";
  } else if (destination.includes("First Aid") || destination.includes("110")) {
    // Route from Section 114 (200, 220) to Medical 110 (near Gate A top ~200, 50)
    dAttr = "M 200,220 L 290,140 L 200,50";
  } else {
    // Default concession stand line
    dAttr = "M 200,220 L 200,140";
  }
  pathEl.setAttribute('d', dAttr);
}

function renderNavigationRoute(recommendation) {
  // If AI chat returns route steps, we switch to Navigate tab and display it
  const navTabBtn = document.querySelector('[data-target="screen-navigation"]');
  if (navTabBtn) {
    navTabBtn.click();
    
    // Inject steps into navigate screen directions
    const container = document.getElementById('route-steps-container');
    const listEl = document.getElementById('route-steps-list');
    
    listEl.innerHTML = '';
    recommendation.steps.forEach((step, idx) => {
      const item = document.createElement('li');
      item.className = 'route-step-item';
      item.innerHTML = `
        <div class="route-step-number" aria-hidden="true">${idx + 1}</div>
        <div class="route-step-text">${step}</div>
      `;
      listEl.appendChild(item);
    });

    container.style.display = 'block';
    drawSVGRouteLine(recommendation.destination || '');
  }
}

/* ==========================================================================
   7. Vision Sign Translation Camera Engine
   ========================================================================== */
let mediaStream = null;

function initCamera() {
  const btnToggle = document.getElementById('btn-camera-toggle');
  const btnCapture = document.getElementById('btn-camera-capture');
  const fileUpload = document.getElementById('camera-file-upload');
  const videoFeed = document.getElementById('camera-feed');
  const previewStill = document.getElementById('camera-still');
  const readyPrompt = document.getElementById('camera-ready-prompt');

  btnToggle.addEventListener('click', async () => {
    if (mediaStream) {
      stopCamera();
    } else {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false
        });
        videoFeed.srcObject = mediaStream;
        videoFeed.style.display = 'block';
        previewStill.style.display = 'none';
        readyPrompt.style.display = 'none';
        btnCapture.disabled = false;
        btnToggle.textContent = "Close Camera";
        btnToggle.classList.remove('btn-primary');
        btnToggle.classList.add('btn-secondary');
        announceToScreenReader("Camera feed started. Frame a stadium sign to scan.");
      } catch (err) {
        console.warn('[Camera] Failed getting camera access, using file fallback:', err.message);
        alert("Camera permission denied or camera unavailable. Please upload a mock sign image below.");
      }
    }
  });

  btnCapture.addEventListener('click', () => {
    if (!mediaStream) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoFeed.videoWidth || 640;
    canvas.height = videoFeed.videoHeight || 480;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoFeed, 0, 0, canvas.width, canvas.height);
    
    const base64Img = canvas.toDataURL('image/jpeg');
    
    // Stop feed
    stopCamera();
    
    // Show still
    previewStill.src = base64Img;
    previewStill.style.display = 'block';
    videoFeed.style.display = 'none';
    readyPrompt.style.display = 'none';
    
    processVisionImage(base64Img);
  });

  // Handle Mock file upload selection
  fileUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Img = event.target.result;
      previewStill.src = base64Img;
      previewStill.style.display = 'block';
      videoFeed.style.display = 'none';
      readyPrompt.style.display = 'none';
      
      processVisionImage(base64Img);
    };
    reader.readAsDataURL(file);
  });
}

function stopCamera() {
  const videoFeed = document.getElementById('camera-feed');
  const btnToggle = document.getElementById('btn-camera-toggle');
  const btnCapture = document.getElementById('btn-camera-capture');
  const readyPrompt = document.getElementById('camera-ready-prompt');

  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    mediaStream = null;
  }
  
  if (videoFeed) videoFeed.style.display = 'none';
  if (readyPrompt) readyPrompt.style.display = 'flex';
  
  if (btnCapture) btnCapture.disabled = true;
  if (btnToggle) {
    btnToggle.textContent = "Start Camera";
    btnToggle.classList.remove('btn-secondary');
    btnToggle.classList.add('btn-primary');
  }
}

async function processVisionImage(base64Image) {
  const resultPanel = document.getElementById('vision-result-panel');
  const translatedTextEl = document.getElementById('vision-translated-text');
  const descEl = document.getElementById('vision-description');
  const detectedTypeEl = document.getElementById('vision-detected-type');
  const navBox = document.getElementById('vision-navigation-box');
  const navEl = document.getElementById('vision-nav-instructions');

  resultPanel.style.display = 'block';
  translatedTextEl.textContent = "Scanning signage...";
  descEl.textContent = "";
  navBox.style.display = 'none';
  
  announceToScreenReader("Sending sign image to Gemini Vision engine.");

  try {
    const response = await fetch(`${API_BASE_URL}/api/vision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: base64Image,
        context: userContext
      })
    });

    if (!response.ok) throw new Error("Vision server error");

    const result = await response.json();

    // Support nullable originalText and translatedText
    if (result.originalText && result.translatedText) {
      translatedTextEl.textContent = `"${result.originalText}" → "${result.translatedText}"`;
    } else {
      const noTextMsg = localizationService.getTranslation('camera.no_text_detected') || 'No readable text detected';
      translatedTextEl.textContent = noTextMsg;
    }

    descEl.textContent = result.description;
    
    // Include confidence if available
    const confidencePercent = result.confidence ? ` (${Math.round(result.confidence * 100)}%)` : '';
    detectedTypeEl.textContent = (result.detectedSignType || 'unknown') + confidencePercent;

    if (result.navigationInstructions || result.recommendedAction) {
      navBox.style.display = 'block';
      let instructionsText = result.navigationInstructions || '';
      if (result.recommendedAction) {
        instructionsText += `\n\nRecommended Action: ${result.recommendedAction}`;
      }
      navEl.textContent = instructionsText;

      const speechPreamble = result.translatedText ? `Translation says: ${result.translatedText}. ` : '';
      speakAudio(`${speechPreamble}Directions: ${result.navigationInstructions || ''} ${result.recommendedAction || ''}`);
    } else {
      navBox.style.display = 'none';
      if (result.translatedText) {
        speakAudio(`Sign translates to: ${result.translatedText}`);
      }
    }

  } catch (error) {
    console.error('[Vision] Analysis exception:', error.message);
    const errorTitle = localizationService.getTranslation('camera.error_title') || 'Analysis Failed';
    const errorDesc = localizationService.getTranslation('camera.error_desc') || 'The image analysis service is temporarily unavailable. Please try again.';
    
    translatedTextEl.textContent = errorTitle;
    descEl.textContent = errorDesc;
    detectedTypeEl.textContent = 'unknown';
    navBox.style.display = 'none';
    navEl.textContent = '';
  }
}

/* ==========================================================================
   8. Accessibility Preferences Engine
   ========================================================================== */
function initAccessibility() {
  const fontSelect = document.getElementById('settings-font-size');
  const btnContrast = document.getElementById('btn-toggle-contrast');
  const btnDyslexia = document.getElementById('btn-toggle-dyslexia');
  const btnMotion = document.getElementById('btn-toggle-motion');
  const btnSimple = document.getElementById('btn-toggle-simple-lang');
  const btnWheelchair = document.getElementById('btn-toggle-wheelchair');

  // Text Scaling Settings
  fontSelect.addEventListener('change', () => {
    const scale = fontSelect.value;
    document.documentElement.style.setProperty('--font-multiplier', scale);
    DEFAULT_PREFERENCES.fontSizeMultiplier = parseFloat(scale);
    announceToScreenReader(`Font size adjusted to ${scale * 100}%`);
    syncUserContext();
  });

  // Switch Toggle wrapper
  function wireToggle(button, prefKey, activeClass, onLabel, offLabel) {
    button.addEventListener('click', () => {
      const active = button.getAttribute('aria-checked') === 'true';
      const nextState = !active;
      
      button.setAttribute('aria-checked', nextState.toString());
      button.textContent = nextState ? onLabel : offLabel;
      button.classList.toggle('btn-primary', nextState);
      
      if (activeClass) {
        document.body.classList.toggle(activeClass, nextState);
      }

      DEFAULT_PREFERENCES[prefKey] = nextState;
      announceToScreenReader(`${button.getAttribute('aria-label')} turned ${nextState ? 'on' : 'off'}`);
      
      syncUserContext();
    });
  }

  wireToggle(btnContrast, 'highContrast', 'high-contrast', 'On', 'Off');
  wireToggle(btnDyslexia, 'dyslexicFriendly', 'dyslexic', 'On', 'Off');
  wireToggle(btnMotion, 'reducedMotion', 'reduced-motion', 'On', 'Off');
  wireToggle(btnSimple, 'simpleLanguage', null, 'On', 'Off');
  wireToggle(btnWheelchair, 'wheelchairRequired', null, 'On', 'Off');
}

/* ==========================================================================
   9. Assistive Speech APIs (Text to Speech & Screen Reader Announce)
   ========================================================================== */
function speakAudio(text) {
  if (speechConfig.synth && !DEFAULT_PREFERENCES.reducedMotion) {
    // Cancel active playback prior to beginning next sentence
    speechConfig.synth.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLangCode(localizationService.currentLanguage);
    speechConfig.synth.speak(utterance);
  }
}

function announceToScreenReader(text) {
  const announcer = document.getElementById('sr-announcer');
  if (announcer) {
    announcer.textContent = text;
  }
}

function applyAIAdjustments(adjustments) {
  if (adjustments.fontSizeMultiplier) {
    const scale = adjustments.fontSizeMultiplier.toString();
    const fontSelect = document.getElementById('settings-font-size');
    if (fontSelect) {
      fontSelect.value = scale;
      document.documentElement.style.setProperty('--font-multiplier', scale);
    }
  }
  
  if (adjustments.highContrast !== undefined) {
    const btnContrast = document.getElementById('btn-toggle-contrast');
    if (btnContrast) {
      const isChecked = btnContrast.getAttribute('aria-checked') === 'true';
      if (isChecked !== adjustments.highContrast) {
        btnContrast.click();
      }
    }
  }
}

// Multilingual and language detection helpers
let pendingLanguageSwitch = null;
const promptedLanguages = new Set(); // Session-scoped: tracks languages we've already asked about
let interactionLanguage = 'en'; // The language the user is currently interacting in (for AI responses)

function initMultilingualSupport() {
  const modal = document.getElementById('language-confirm-modal');
  const btnSwitch = document.getElementById('btn-lang-switch');
  const btnCancel = document.getElementById('btn-lang-cancel');
  const btnAlways = document.getElementById('btn-lang-always');
  const btnNever = document.getElementById('btn-lang-never');

  if (btnSwitch) {
    btnSwitch.addEventListener('click', async () => {
      if (pendingLanguageSwitch) {
        promptedLanguages.add(pendingLanguageSwitch);
        await localizationService.setLanguage(pendingLanguageSwitch);
        syncUserContext();
      }
      modal.style.display = 'none';
      pendingLanguageSwitch = null;
    });
  }

  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      // "Not now" — remember we already asked about this language for this session
      if (pendingLanguageSwitch) {
        promptedLanguages.add(pendingLanguageSwitch);
      }
      modal.style.display = 'none';
      pendingLanguageSwitch = null;
    });
  }

  if (btnAlways) {
    btnAlways.addEventListener('click', async () => {
      if (pendingLanguageSwitch) {
        promptedLanguages.add(pendingLanguageSwitch);
        await localizationService.setLanguage(pendingLanguageSwitch);
        // Persist so it loads automatically next session
        localStorage.setItem('preferredLanguage', pendingLanguageSwitch);
        syncUserContext();
      }
      modal.style.display = 'none';
      pendingLanguageSwitch = null;
    });
  }

  if (btnNever) {
    btnNever.addEventListener('click', () => {
      localizationService.blockAutoDetect();
      modal.style.display = 'none';
      pendingLanguageSwitch = null;
    });
  }

  // Hook custom event to dynamic updates
  document.addEventListener('languageChanged', (e) => {
    const newLang = e.detail.language;
    updateSpeechLanguages(newLang);

    // Re-fetch displayed navigation steps in the new language
    const container = document.getElementById('route-steps-container');
    if (lastNavRequest && container && container.style.display !== 'none') {
      console.log(`[i18n] Language changed to ${newLang}, re-fetching navigation steps...`);
      fetchAndRenderDirections(lastNavRequest.origin, lastNavRequest.destination);
    }
  });
}

function handleLanguageDetection(detection) {
  const { detectedLanguage, languageConfidence, languageName } = detection;

  // Always track the user's current interaction language
  if (detectedLanguage && languageConfidence > 0.70) {
    interactionLanguage = detectedLanguage;
  }

  // Don't show the modal if auto-detect is blocked
  if (localizationService.autoDetectBlocked) return;

  // Don't show if detected language matches the current UI language
  if (detectedLanguage === localizationService.currentLanguage) return;

  // Only ask ONCE per language per session
  if (promptedLanguages.has(detectedLanguage)) return;

  // Only ask if confidence is high
  if (languageConfidence > 0.90) {
    showLanguageSwitchConfirmation(detectedLanguage, languageName);
  }
}

function showLanguageSwitchConfirmation(langCode, langName) {
  pendingLanguageSwitch = langCode;
  const modal = document.getElementById('language-confirm-modal');
  const descEl = document.getElementById('lang-modal-desc');

  if (modal && descEl) {
    descEl.textContent = `We've detected that you prefer ${langName}. Would you like Aura to switch the interface to ${langName}?`;
    modal.style.display = 'flex';
  }
}

function updateSpeechLanguages(lang) {
  const fullLangCode = getSpeechLangCode(lang);
  if (speechConfig.recognition) {
    speechConfig.recognition.lang = fullLangCode;
    console.log(`[SpeechToText] Recognition language updated to: ${fullLangCode}`);
  }
}

function getSpeechLangCode(lang) {
  const speechMapping = {
    'en': 'en-US',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'de': 'de-DE',
    'pt': 'pt-PT',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'ar': 'ar-SA',
    'hi': 'hi-IN',
    'it': 'it-IT'
  };
  return speechMapping[lang] || 'en-US';
}


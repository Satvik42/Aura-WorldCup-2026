# Aura — Ambient Universal Routing Assistant 🏟️

### GenAI-Powered Context-Aware Stadium Assistant for FIFA World Cup 2026

> **Challenge Vertical: Smart Stadium Operations & Fan Experience**

Aura is a mobile-first Progressive Web Application (PWA) that serves as a **Context-Aware Decision Engine** for international football fans attending FIFA World Cup 2026. It integrates real-time stadium operations, crowd intelligence, multilingual communication, accessibility features, and **Google Gemini AI** as the primary reasoning engine — delivering a smart, dynamic assistant that makes logical decisions based on user context.

---

## 🎯 Chosen Vertical

**Smart Stadium Operations & Fan Experience** — Aura acts as an ambient, always-on stadium companion that understands each fan's unique context (seat location, language preference, accessibility needs, real-time crowd data) and proactively delivers personalized guidance. The persona is that of a knowledgeable, multilingual stadium concierge powered by Generative AI.

---

## 🧠 Approach & Logic

### Core Design Principle: AI-First Architecture

Aura's architecture places **Google Gemini AI** as the **primary response engine** for all user interactions. Rather than building rigid decision trees, every user query flows through an intelligent pipeline:

1. **Context Collection** → User location, seat, preferences, accessibility settings, crowd density, and weather are gathered as real-time signals.
2. **Intent Classification** → Gemini classifies the user's intent (navigation, information, emergency, general knowledge) to route the query appropriately.
3. **Contextual Prompt Building** → A rich prompt is assembled that includes stadium-specific context (gate congestion, transit status, facility locations) alongside the user's query.
4. **Gemini Reasoning** → Gemini generates a natural, context-aware response — whether answering about stadium rules, providing directions, translating signs, or discussing general World Cup knowledge.
5. **Firestore as Supplementary Data** → Firestore serves as a structured data layer for stadium operations (gate status, alerts, facility info), but **never replaces** Gemini's reasoning capability.

### Decision-Making Logic

```
User Query
    ↓
Language Detection (Gemini) → Auto-detect & offer UI language switch
    ↓
Intent Classification (Gemini) → Categorize: navigation | info | emergency | general
    ↓
Context Enrichment → Inject: seat, gate, crowd data, weather, accessibility prefs
    ↓
Gemini Reasoning Engine → Generate contextual, personalized response
    ↓
Response Formatting → Structure for UI (text, directions, alerts)
    ↓
Multilingual Delivery → Respond in user's preferred language
```

---

## ⚙️ How the Solution Works

### Architecture Overview

```
User (Mobile Browser / PWA)
    ↓
Firebase Hosting (Static PWA Frontend)
    ↓ REST API calls
Render Web Service (Node.js + Express Backend)
    ↓
┌─────────────────────────────────────────┐
│  Google Gemini 1.5 Flash (AI Engine)    │
│  ├── Chat & Q&A reasoning              │
│  ├── Intent classification              │
│  ├── Language detection                 │
│  ├── Vision/Sign translation            │
│  └── Contextual prompt building         │
├─────────────────────────────────────────┤
│  Firebase Firestore (Operational Data)  │
│  ├── Gate congestion status             │
│  ├── Facility locations & wait times    │
│  ├── Transit schedules                  │
│  └── Emergency alerts                   │
└─────────────────────────────────────────┘
```

### Frontend Stack
- **HTML5 / CSS3 / Vanilla JavaScript** — No framework dependencies for maximum performance
- **PWA** with offline support via Service Worker caching
- **Responsive mobile-first design** with Inter typography and a polished UI
- **SVG icons** throughout for crisp rendering at any resolution

### Backend Stack
- **Node.js + Express** server hosted on Render
- **Google Gemini 1.5 Flash** for all AI reasoning
- **Firebase Admin SDK** for Firestore database access
- **CORS-enabled** REST API with environment-based configuration

### Key Features

| Feature | Description |
|:---|:---|
| **AI Chat Assistant** | Natural language Q&A powered by Gemini — answers anything from stadium rules to general World Cup knowledge |
| **Sign Translation Camera** | Upload/capture a photo of any stadium sign → Gemini Vision analyzes, describes, and translates it |
| **Context-Aware Navigation** | Route planning with real-time gate congestion data and crowd-optimized directions |
| **Multilingual Support** | Auto-detects user language (90%+ confidence), offers UI switch, and responds in the detected language |
| **Live Dashboard** | Real-time weather, crowd density, transit updates, and AI-generated ambient prompts |
| **Accessibility Controls** | Font scaling, high contrast mode, dyslexia-friendly fonts, reduced motion, step-free routing, screen reader announcements |
| **Voice Input/Output** | Speech-to-text input and text-to-speech output in the user's preferred language |

### Request Flow (Chat Example)

```
1. User types: "What are the rules about bringing bags into the stadium?"
2. Frontend sends POST /api/chat with { message, context: { seat, gate, language, ... } }
3. Backend classifies intent → "information"
4. Backend builds contextual prompt with stadium data + user context
5. Gemini generates a natural, detailed response about bag policies
6. Response is formatted and returned in the user's preferred language
7. Frontend displays the response with TTS option
```

### Request Flow (Vision/Sign Translation)

```
1. User uploads/captures a photo of a stadium sign
2. Frontend sends POST /api/vision/analyze with the image
3. Backend sends image to Gemini Vision for analysis
4. Gemini identifies sign type, reads text, provides translation + context
5. Response includes: detected type, translation, description, and navigation tips
6. Frontend displays structured analysis result
```

---

## 📁 Project Structure

```
├── frontend/
│   ├── index.html              # Main PWA shell with all 5 screens
│   ├── app.js                  # Core application logic & API integration
│   ├── styles/main.css         # Design system & responsive styles
│   ├── sw.js                   # Service Worker for offline caching
│   ├── manifest.json           # PWA manifest
│   ├── assets/                 # Icons, images (icon-192.png, icon-512.png)
│   ├── locales/                # i18n translation packs (en, es, fr, hi, ar, pt, de, ja, ko, zh)
│   └── services/               # Frontend service modules (localization, etc.)
│
├── backend/
│   ├── index.js                # Express server entry point
│   ├── config/                 # Firebase & app configuration
│   ├── controllers/            # Route handlers (chat, vision, navigation, context)
│   ├── services/               # Core services (Gemini AI, Firestore, prompt builder, intent classifier, language detection)
│   ├── routes/                 # Express route definitions
│   ├── utils/                  # Utility helpers (response formatter, etc.)
│   ├── scripts/                # Integration & pipeline test suites
│   └── package.json            # Node.js dependencies
│
├── README.md                   # This file
├── firebase.json               # Firebase Hosting configuration
├── .firebaserc                 # Firebase project alias
└── .gitignore                  # Git ignore rules
```

---

## 🔐 Security

- **API keys** are stored in environment variables (`.env`), never committed to the repository
- **`.gitignore`** excludes `.env`, `service-account.json`, `node_modules/`, and Firebase credentials
- **CORS** is configured with a strict allowlist of origins
- **Input sanitization** on all API endpoints
- **Firebase Admin SDK** uses service account credentials securely via environment variables
- **No client-side API keys** — all Gemini/Maps calls are proxied through the backend

---

## ♿ Accessibility

Aura is designed with WCAG 2.1 AA compliance as a goal:

- **Semantic HTML5** with proper ARIA roles, labels, and live regions
- **Screen reader announcements** for all navigation and state changes
- **Keyboard navigable** interface with focus management
- **Configurable text scaling** (100% / 120% / 140%)
- **High contrast mode** toggle
- **Dyslexia-friendly font** toggle
- **Reduced motion mode** for vestibular sensitivity
- **Step-free routing** option for wheelchair users
- **Voice input/output** for hands-free operation
- **Multilingual TTS** with language-appropriate voice synthesis

---

## 🧪 Testing

### Automated Integration Tests
```bash
cd backend

# Run full API integration test suite
node scripts/run_tests.js

# Run AI assistant pipeline tests
node scripts/assistant_pipeline_tests.js

# Run multilingual detection tests
node scripts/multilingual_tests.js
```

### Test Coverage
- **Chat endpoint**: Verifies Gemini responds naturally to both stadium-specific and general knowledge questions
- **Vision endpoint**: Validates image analysis pipeline with timeout handling
- **Navigation endpoint**: Tests route calculation with congestion-aware logic
- **Language detection**: Confirms auto-detection across 10+ languages with confidence scoring
- **Intent classification**: Validates query categorization accuracy
- **Firestore fallback**: Ensures graceful degradation when database is unavailable

---

## 📋 Assumptions

1. **Stadium Context**: The prototype simulates MetLife Stadium (East Rutherford, NJ) as the primary venue for demonstration purposes. Crowd density, gate status, and facility data are pre-seeded in Firestore.
2. **Gemini Model Availability**: The application uses `gemini-1.5-flash` as the primary model with automatic fallback to ensure availability within free-tier API quotas.
3. **Camera Access**: Sign translation works via both device camera (where available) and file upload fallback for environments without camera permissions.
4. **Language Support**: Full UI localization is provided for 10 languages (English, Spanish, French, Hindi, Arabic, Portuguese, German, Japanese, Korean, Chinese). Gemini can respond in any language detected.
5. **Network Connectivity**: The PWA caches critical assets via Service Worker for offline resilience, but AI features require an active network connection to reach the Gemini API.
6. **Free Tier Constraints**: Rate limiting and model fallback chains are implemented to gracefully handle API quota limits on free-tier Gemini access.

---

## 🚀 Deployment

### Prerequisites
- Node.js 18+
- Firebase CLI (`npm install -g firebase-tools`)
- A Google Cloud project with Gemini API enabled
- A Render account for backend hosting

### Local Development
```bash
# Install backend dependencies
cd backend
npm install

# Create .env file with required variables (see table below)
# Start development server
npm run dev
```

### Environment Variables

| Variable | Description | Example |
|:---|:---|:---|
| `PORT` | Express server port | `8080` |
| `NODE_ENV` | Environment mode | `production` |
| `GEMINI_API_KEY` | Google Gemini API Key | `AIzaSy...` |
| `MAPS_API_KEY` | Google Maps API Key | `AIzaSy...` |
| `FIREBASE_PROJECT_ID` | Firebase project ID | `aura-worldcup-2026` |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin SDK email | `firebase-adminsdk-...@...iam.gserviceaccount.com` |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin SDK private key | `-----BEGIN PRIVATE KEY-----\n...` |
| `ALLOWED_ORIGINS` | Extra CORS origins | `https://customdomain.com` |

### Deploy Backend (Render)
1. Connect GitHub repo to Render → New Web Service
2. Set **Root Directory** to `backend`, **Build Command** to `npm install`, **Start Command** to `node index.js`
3. Add environment variables in Render dashboard
4. Render auto-deploys on every push to `main`

### Deploy Frontend (Firebase Hosting)
```bash
firebase deploy --only hosting
```

---

## 🔗 Live Links

- **Frontend (Firebase)**: Hosted on Firebase Hosting
- **Backend (Render)**: `https://aura-backend.onrender.com`
- **Repository**: [github.com/Satvik42/Aura-WorldCup-2026](https://github.com/Satvik42/Aura-WorldCup-2026)

---

## 📄 License

Built for the Google GenAI Hackathon — FIFA World Cup 2026 Challenge.

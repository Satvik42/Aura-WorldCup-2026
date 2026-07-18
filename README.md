# Aura — Ambient Universal Routing Assistant
### GenAI-powered Context-Aware Stadium Assistant for FIFA World Cup 2026

Aura is a mobile-first Progressive Web Application (PWA) that acts as a **Context-Aware Decision Engine**, assisting international football fans before, during, and after a match. It integrates real-time stadium operations, location awareness, crowd intelligence, multilingual communication, accessibility, and Gemini-powered reasoning.

---

## Architecture Overview

```
User
  ↓
Firebase Hosting (PWA Frontend)
  ↓ [API Calls with API_BASE_URL prefix]
Render Web Service (Express Backend)
  ↓
Firestore Database + Google Maps + Google Gemini Flash 3.5
```

- **Frontend**: Hosted on Firebase Hosting, built with standard HTML, CSS, and Vanilla JavaScript (PWA).
- **Backend**: Hosted on Render, running a Node.js + Express service.
- **AI Engine**: Google Gemini Flash 3.5 API.
- **Database**: Firebase Firestore.

---

## Environment Variables

For the backend to initialize correctly, configure the following environment variables in your Render Web Service dashboard under the **Environment** tab, or place them in a `.env` file at the root of the project for local development:

| Variable Name | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Port for the Express server to listen on. | `8080` |
| `NODE_ENV` | Environment configuration (e.g., `production`, `development`). | `production` |
| `GEMINI_API_KEY` | Your Google Gemini API Key. | `AIzaSy...` |
| `MAPS_API_KEY` | Google Maps API Key for location lookup services. | `AIzaSy...` |
| `FIREBASE_PROJECT_ID` | The ID of your Firebase project. | `aura-worldcup-2026` |
| `FIREBASE_CLIENT_EMAIL` | The client email for the Firebase Admin SDK service account. | `firebase-adminsdk-...@...iam.gserviceaccount.com` |
| `FIREBASE_PRIVATE_KEY` | The private key for the Firebase Admin SDK service account (handles multiline with `\n`). | `-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----` |
| `ALLOWED_ORIGINS` | Comma-separated list of extra origins allowed by CORS. | `https://customdomain.com` |

---

## Render Deployment

### 1. Web Service Setup
1. Log in to your [Render Dashboard](https://dashboard.render.com).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub repository: `Satvik42/Aura-WorldCup-2026`.
4. Configure the service settings:
   - **Name**: `aura-backend`
   - **Environment**: `Node`
   - **Region**: Select your preferred region (e.g., `Oregon (US West)`).
   - **Branch**: `main` (or your active branch).
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **StartCommand**: `node index.js`
   - **Plan**: `Free` or `Starter`
5. Click **Advanced** and populate the environment variables listed in the section above.
6. Set the **Health Check Path** to: `/health`

### 2. Auto-Deployments
Render automatically triggers a build and deploy on every push to your tracked branch.

---

## Local Development & Testing

### Installation
From the root directory, navigate to the `backend` folder and install dependencies:
```bash
cd backend
npm install
```

### Running Backend Locally
You can run the server locally using nodemon (dev mode) or standard node:
```bash
# Developer mode (with hot reloading)
npm run dev

# Production start
npm start
```

### Running Integration Tests
To verify all REST API endpoints, Firestore fallback connectivity, and Gemini JSON schema compatibility:
```bash
cd backend
node scripts/run_tests.js
```

---

## API Base URL Configuration

### Frontend Connection to Render
When the PWA frontend is hosted separately on Firebase Hosting, it must explicitly target your Render backend URL.
1. Open the [frontend/app.js](file:///Users/satvikum/Documents/untitled%20folder/frontend/app.js) file.
2. Locate the `API_BASE_URL` constant definition at the top of the file:
   ```javascript
   const API_BASE_URL = 'https://aura-backend.onrender.com'; // Replace with your Render URL
   ```
3. Update it with your live Render backend URL. If the backend is serving both the static frontend and APIs together, you can leave it empty (`''`).

---

## Deployment Workflow

1. **Commit & Push Code**: Push backend changes to GitHub. Render will automatically build and deploy.
2. **Retrieve Backend URL**: Once Render deployment succeeds, copy the live URL (e.g. `https://aura-backend.onrender.com`).
3. **Configure Frontend**: Update `API_BASE_URL` in [frontend/app.js](file:///Users/satvikum/Documents/untitled%20folder/frontend/app.js) with the copied Render URL.
4. **Deploy Frontend**: Run Firebase deploy to push updated PWA files to Firebase Hosting:
   ```bash
   firebase deploy --only hosting
   ```

---

## Context-Aware Multilingual Experience

Aura incorporates language directly as a core context signal, ensuring a natural, highly accessible experience for international stadium visitors.

### 1. Language Context Engine
The user's preferred language is dynamically loaded and integrated into the **Context Engine**. When context synchronizations or chat queries occur, the `languageContext` (containing the preferred language code and auto-detection settings) is sent as part of the request payload, instructing Gemini to respond strictly in the preferred language.

### 2. Localization Architecture
* **Centralized Localization**: Translations are located in standard JSON files under `frontend/locales/` (e.g. `en.json`, `es.json`, `fr.json`).
* **DOM Decorator Engine**: UI elements are decorated with `data-i18n`, `data-i18n-placeholder`, and `data-i18n-aria` attributes. The frontend `LocalizationService` (in `frontend/services/localizationService.js`) lazy-loads the active dictionary pack, caches it in memory, and translates elements inline without page reloads.
* **Service Worker Caching**: The locales directory is pre-cached in `sw.js` (under cache storage `aura-v7`) ensuring 100% offline availability of translation packs.

### 3. Language Detection Flow
1. **Detection Layer**: Text inputs are analyzed dynamically on the backend using a specialized Gemini evaluation.
2. **Confidence-Based Switching**: If Gemini detects that the user is typing/speaking in a different language with **>90% confidence**, the frontend receives this recommendation and triggers a lightweight, screen-reader-accessible confirmation modal.
3. **Persisted Choice**: The user can choose to switch language for the session, remember it permanently (stored in `localStorage` and synchronized with the user profile), skip it, or block detection permanently ("Never ask again").

### 4. Speech and Voice Navigation Flow
* **Speech to Text**: The browser's Web Speech API (`SpeechRecognition`) is dynamically updated with the active language mapping (e.g. `es-ES` for Spanish) so it understands spoken language in the selected dialect.
* **Speech Synthesis**: Output speech utterances are dynamically set to the active language code, matching voice synthesis with response text.
* **Localized Instructions**: Stadium queue details, directions, alerts, and accessibility instructions are fully translated by Gemini before being delivered.

### 5. Fallback Strategy
If translation files are missing, the UI defaults to English. If the Gemini API experiences service limits or network failures, the request falls back gracefully to a structured mock generator that provides localized text, ensuring the application remains robust and responsive at all times.

---

## Running Multilingual Integration Tests

To run the dedicated backend integration tests for language detection and schema compliance:
```bash
node backend/scripts/multilingual_tests.js
```

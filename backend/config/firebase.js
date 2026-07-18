import admin from 'firebase-admin';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load dotenv from project root first, then fallback to current directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

let db = null;
let auth = null;

try {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'aura-worldcup-2026';
  
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    console.log(`[Firebase] Using Firestore Emulator at ${process.env.FIRESTORE_EMULATOR_HOST}`);
  }
  
  let credential = null;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (privateKey) {
    // Handle multiline private keys correctly
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  if (projectId && clientEmail && privateKey) {
    try {
      credential = admin.credential.cert({
        projectId,
        clientEmail,
        privateKey
      });
      console.log(`[Firebase] Service account credential loaded successfully from environment variables.`);
    } catch (err) {
      console.error(`[Firebase] Error initializing credential from environment variables:`, err.message);
    }
  }

  // Fallback to key files if environment variables are not fully set
  if (!credential) {
    const possibleKeys = [
      path.resolve(__dirname, '../service-account.json'),
      path.resolve(__dirname, '../service-acount.json'),
      path.resolve(__dirname, '../../service-account.json'),
      path.resolve(__dirname, '../../service-acount.json')
    ];

    // If set in env, resolve and try to load it
    const envCredPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (envCredPath) {
      possibleKeys.unshift(path.resolve(process.cwd(), envCredPath));
      possibleKeys.unshift(path.resolve(__dirname, '../..', envCredPath));
      possibleKeys.unshift(path.resolve(__dirname, '..', envCredPath));
    }

    // Scan files and load credentials
    for (const keyPath of possibleKeys) {
      if (fs.existsSync(keyPath)) {
        try {
          const keyObj = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
          credential = admin.credential.cert(keyObj);
          console.log(`[Firebase] Service account credential loaded successfully from: ${path.basename(keyPath)}`);
          break;
        } catch (err) {
          console.error(`[Firebase] Error reading service account at ${keyPath}:`, err.message);
        }
      }
    }
  }
  
  if (admin.apps.length === 0) {
    const options = { projectId };
    if (credential) {
      options.credential = credential;
    }
    admin.initializeApp(options);
  }
  
  db = admin.firestore();
  auth = admin.auth();
  console.log('[Firebase] Successfully initialized Admin SDK for project:', projectId);
} catch (error) {
  console.warn('[Firebase] Initialization warning. Fallback mock will be used on DB query failure:', error.message);
  db = null;
  auth = null;
}

export { db, auth, admin };

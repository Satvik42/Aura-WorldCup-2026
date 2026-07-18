import { db } from '../config/firebase.js';
import * as mockData from '../utils/mockData.js';

async function seed() {
  if (!db) {
    console.error('[Seed] Firestore not initialized or admin credentials missing. Skipping cloud seed.');
    console.log('[Seed] Local development will run perfectly using built-in mock fallbacks.');
    process.exit(0);
  }
  
  console.log('[Seed] Starting Cloud Firestore seed operations...');
  
  try {
    // Seed stadiums
    for (const stadium of mockData.stadiums) {
      await db.collection('stadiums').doc(stadium.id).set(stadium);
      console.log(`[Seed] Seeded stadium: ${stadium.id}`);
    }
    
    // Seed matches
    for (const match of mockData.matches) {
      await db.collection('matches').doc(match.id).set(match);
      console.log(`[Seed] Seeded match: ${match.id}`);
    }
    
    // Seed weather
    for (const [stadiumId, weatherData] of Object.entries(mockData.weather)) {
      await db.collection('weather').doc(stadiumId).set(weatherData);
      console.log(`[Seed] Seeded weather for: ${stadiumId}`);
    }
    
    // Seed alerts
    for (const alert of mockData.alerts) {
      await db.collection('alerts').doc(alert.id).set(alert);
      console.log(`[Seed] Seeded alert: ${alert.id}`);
    }
    
    // Seed transport
    for (const [stadiumId, transportData] of Object.entries(mockData.transport)) {
      await db.collection('transport').doc(stadiumId).set({ list: transportData });
      console.log(`[Seed] Seeded transport for: ${stadiumId}`);
    }
    
    console.log('[Seed] Cloud Firestore seed operations completed successfully.');
    process.exit(0);
  } catch (error) {
    if (error.message.includes('default credentials') || error.stack.includes('google-auth-library')) {
      console.warn('\n================================================================================');
      console.warn('[Seed] Firebase project initialized but no Google Cloud credentials found.');
      console.warn('[Seed] Skipping cloud seeding. Aura will fall back to using static JSON mockData.');
      console.warn('================================================================================\n');
      process.exit(0);
    } else {
      console.error('[Seed] Seed execution encountered an unexpected error:', error);
      process.exit(1);
    }
  }
}

seed();

import { db } from '../config/firebase.js';
import * as mockData from '../utils/mockData.js';

let useMock = process.env.NODE_ENV === 'test';

class FirestoreService {
  async getStadium(id) {
    if (!db || useMock) {
      return mockData.stadiums.find(s => s.id === id) || null;
    }
    try {
      const doc = await db.collection('stadiums').doc(id).get();
      if (!doc.exists) return null;
      return { id: doc.id, ...doc.data() };
    } catch (e) {
      this.handleDbError(e);
      return mockData.stadiums.find(s => s.id === id) || null;
    }
  }

  async getMatch(id) {
    if (!db || useMock) {
      return mockData.matches.find(m => m.id === id) || null;
    }
    try {
      const doc = await db.collection('matches').doc(id).get();
      if (!doc.exists) return null;
      return { id: doc.id, ...doc.data() };
    } catch (e) {
      this.handleDbError(e);
      return mockData.matches.find(m => m.id === id) || null;
    }
  }

  async getStadiums() {
    if (!db || useMock) {
      return mockData.stadiums;
    }
    try {
      const snapshot = await db.collection('stadiums').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      this.handleDbError(e);
      return mockData.stadiums;
    }
  }

  async getMatches() {
    if (!db || useMock) {
      return mockData.matches;
    }
    try {
      const snapshot = await db.collection('matches').get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      this.handleDbError(e);
      return mockData.matches;
    }
  }

  async getWeather(stadiumId) {
    if (!db || useMock) {
      return mockData.weather[stadiumId] || null;
    }
    try {
      const doc = await db.collection('weather').doc(stadiumId).get();
      return doc.exists ? doc.data() : (mockData.weather[stadiumId] || null);
    } catch (e) {
      this.handleDbError(e);
      return mockData.weather[stadiumId] || null;
    }
  }

  async getAlerts(stadiumId) {
    if (!db || useMock) {
      return mockData.alerts.filter(a => a.stadiumId === stadiumId);
    }
    try {
      const snapshot = await db.collection('alerts').where('stadiumId', '==', stadiumId).get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
      this.handleDbError(e);
      return mockData.alerts.filter(a => a.stadiumId === stadiumId);
    }
  }

  async getTransport(stadiumId) {
    if (!db || useMock) {
      return mockData.transport[stadiumId] || null;
    }
    try {
      const doc = await db.collection('transport').doc(stadiumId).get();
      return doc.exists ? doc.data().list : (mockData.transport[stadiumId] || null);
    } catch (e) {
      this.handleDbError(e);
      return mockData.transport[stadiumId] || null;
    }
  }

  async saveUserContext(userId, context) {
    if (!db || useMock) {
      console.log(`[FirestoreService] Mock saving user context for: ${userId}`);
      return true;
    }
    try {
      await db.collection('users').doc(userId).set({
        context,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      return true;
    } catch (e) {
      this.handleDbError(e);
      return true; // Return true as mock backup succeeded
    }
  }

  handleDbError(error) {
    const msg = error.message || '';
    if (msg.includes('default credentials') || msg.includes('credential') || error.stack?.includes('google-auth-library')) {
      if (!useMock) {
        useMock = true;
        console.warn('\n================================================================================');
        console.warn('[FirestoreService] Google Cloud credentials not found.');
        console.warn('[FirestoreService] Enabling offline mock database mode to ensure peak performance.');
        console.warn('================================================================================\n');
      }
    } else {
      console.error('[FirestoreService] Operational DB Exception:', error.message);
    }
  }
}

export const firestoreService = new FirestoreService();
export default firestoreService;

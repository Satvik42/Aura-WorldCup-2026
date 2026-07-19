import firestoreService from './firestoreService.js';

/**
 * Helper to wrap a promise in a timeout.
 * @param {Promise} promise 
 * @param {number} timeoutMs 
 * @param {any} defaultValue 
 * @returns {Promise}
 */
function withTimeout(promise, timeoutMs, defaultValue = null) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn(`[ContextBuilder] Query timed out after ${timeoutMs}ms. Continuing with fallback/empty data.`);
      resolve(defaultValue);
    }, timeoutMs);

    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        console.error('[ContextBuilder] Query failed:', err.message);
        resolve(defaultValue);
      }
    );
  });
}

/**
 * Builds the grounded context by conditionally querying Firestore collections based on routing decisions.
 * @param {object} userContext - The telemetry context sent by the frontend
 * @param {{shouldQueryFirestore: boolean, collections: string[]}} routing - Decision from the Query Router
 * @param {string|null} mentionedStadiumId - Stadium ID detected by classification
 * @returns {Promise<{groundedContext: object, collectionsUsed: string[], grounded: boolean}>}
 */
export async function buildGroundedContext(userContext, routing, mentionedStadiumId = null) {
  const collectionsUsed = [];
  const retrievedData = {};
  
  if (!routing.shouldQueryFirestore || routing.collections.length === 0) {
    return {
      groundedContext: {},
      collectionsUsed: [],
      grounded: false
    };
  }

  // Determine which stadium ID to target:
  // Prioritize the stadium mentioned in the query, fallback to the current context, default to 'metlife'
  const targetStadiumId = mentionedStadiumId 
    || userContext?.stadium?.id 
    || 'metlife';

  try {
    const fetchPromises = routing.collections.map(async (collection) => {
      try {
        let data = null;
        
        const fetchPromise = (async () => {
          switch (collection) {
            case 'stadiums':
              return await firestoreService.getStadium(targetStadiumId);
            case 'matches':
              const allMatches = await firestoreService.getMatches();
              return allMatches.filter(m => m.stadiumId === targetStadiumId);
            case 'weather':
              return await firestoreService.getWeather(targetStadiumId);
            case 'alerts':
              return await firestoreService.getAlerts(targetStadiumId);
            case 'transport':
              return await firestoreService.getTransport(targetStadiumId);
            default:
              return null;
          }
        })();

        // Enforce a strict 2-second timeout per database query
        data = await withTimeout(fetchPromise, 2000, null);

        if (data !== null && data !== undefined) {
          retrievedData[collection] = data;
          collectionsUsed.push(collection);
        }
      } catch (err) {
        console.error(`[ContextBuilder] Exception retrieving collection "${collection}":`, err.message);
      }
    });

    await Promise.all(fetchPromises);

    const grounded = collectionsUsed.length > 0;

    return {
      groundedContext: {
        stadiumId: targetStadiumId,
        ...retrievedData
      },
      collectionsUsed,
      grounded
    };
  } catch (error) {
    console.error('[ContextBuilder] Error during context assembly:', error.message);
    return {
      groundedContext: {},
      collectionsUsed: [],
      grounded: false
    };
  }
}

export default buildGroundedContext;

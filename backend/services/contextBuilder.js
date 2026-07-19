import firestoreService from './firestoreService.js';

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
        switch (collection) {
          case 'stadiums':
            data = await firestoreService.getStadium(targetStadiumId);
            break;
          case 'matches':
            const allMatches = await firestoreService.getMatches();
            data = allMatches.filter(m => m.stadiumId === targetStadiumId);
            break;
          case 'weather':
            data = await firestoreService.getWeather(targetStadiumId);
            break;
          case 'alerts':
            data = await firestoreService.getAlerts(targetStadiumId);
            break;
          case 'transport':
            data = await firestoreService.getTransport(targetStadiumId);
            break;
        }

        if (data !== null && data !== undefined) {
          retrievedData[collection] = data;
          collectionsUsed.push(collection);
        }
      } catch (err) {
        console.error(`[ContextBuilder] Error retrieving collection "${collection}":`, err.message);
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

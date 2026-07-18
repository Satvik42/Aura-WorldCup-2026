import firestoreService from '../services/firestoreService.js';

export async function buildUnifiedContext(req, res) {
  try {
    const { 
      userId = "anonymous",
      location = {}, 
      matchId = null, 
      stadiumId = null, 
      accessibility = {}, 
      preferences = {},
      deviceLanguage = "en",
      languageContext = { preferredLanguage: "en", autoDetectBlocked: false }
    } = req.body;

    const lat = location.latitude;
    const lng = location.longitude;

    // 1. Resolve Stadium:
    // If explicit stadiumId is provided, use it. Otherwise, attempt GPS proximity lookup.
    // MetLife Stadium coordinates are ~40.8135, -74.0743. Estadio Azteca: ~19.3029, -99.1505.
    let resolvedStadiumId = stadiumId;
    if (!resolvedStadiumId && lat && lng) {
      // Very basic bounding box proximity check for mock demo:
      const distToMetlife = Math.sqrt(Math.pow(lat - 40.8135, 2) + Math.pow(lng - (-74.0743), 2));
      const distToAzteca = Math.sqrt(Math.pow(lat - 19.3029, 2) + Math.pow(lng - (-99.1505), 2));
      
      resolvedStadiumId = distToMetlife < distToAzteca ? "metlife" : "azteca";
    } else if (!resolvedStadiumId) {
      // Default fallback
      resolvedStadiumId = "metlife";
    }

    const stadium = await firestoreService.getStadium(resolvedStadiumId);

    // 2. Resolve Match:
    // If matchId is provided, fetch it. Otherwise, query matches for this stadium.
    let match = null;
    if (matchId) {
      match = await firestoreService.getMatch(matchId);
    } else if (stadium) {
      const allMatches = await firestoreService.getMatches();
      match = allMatches.find(m => m.stadiumId === resolvedStadiumId) || null;
    }

    // 3. Fetch current weather and transport status
    const weather = resolvedStadiumId ? await firestoreService.getWeather(resolvedStadiumId) : null;
    const transport = resolvedStadiumId ? await firestoreService.getTransport(resolvedStadiumId) : null;
    const alerts = resolvedStadiumId ? await firestoreService.getAlerts(resolvedStadiumId) : [];

    // 4. Construct Unified Context Object
    const unifiedContext = {
      timestamp: new Date().toISOString(),
      userId,
      deviceLanguage,
      languageContext: {
        preferredLanguage: languageContext.preferredLanguage || "en",
        autoDetectBlocked: languageContext.autoDetectBlocked || false
      },
      location: {
        latitude: lat || null,
        longitude: lng || null,
        name: stadium ? `${stadium.name} Concourse` : "Unknown Location"
      },
      stadium: stadium ? {
        id: stadium.id,
        name: stadium.name,
        city: stadium.city,
        gates: stadium.gates,
        facilities: stadium.facilities,
        accessibilityServices: stadium.accessibilityServices,
        manual: stadium.manual
      } : null,
      match: match ? {
        id: match.id,
        teams: `${match.homeTeam} vs ${match.awayTeam}`,
        status: match.status,
        timeline: match.timeline
      } : null,
      weather,
      transport,
      alerts,
      accessibility: {
        wheelchairRequired: accessibility.wheelchairRequired || false,
        visualDifficulty: accessibility.visualDifficulty || false,
        hearingDifficulty: accessibility.hearingDifficulty || false,
        dyslexiaFriendly: accessibility.dyslexiaFriendly || false
      },
      preferences: {
        simpleLanguage: preferences.simpleLanguage || false,
        reducedMotion: preferences.reducedMotion || false,
        highContrast: preferences.highContrast || false,
        fontSizeMultiplier: preferences.fontSizeMultiplier || 1.0
      }
    };

    // Save to user collection asynchronously
    if (userId !== "anonymous") {
      firestoreService.saveUserContext(userId, unifiedContext).catch(err => {
        console.error('[contextController] Error saving context asynchronously:', err.message);
      });
    }

    return res.status(200).json(unifiedContext);
  } catch (error) {
    console.error('[contextController] Error building context:', error);
    return res.status(500).json({ error: "Internal server error building user context" });
  }
}

import firestoreService from '../services/firestoreService.js';

export async function getMatches(req, res) {
  try {
    const matches = await firestoreService.getMatches();
    return res.status(200).json(matches);
  } catch (error) {
    console.error('[dataController] Error in getMatches:', error);
    return res.status(500).json({ error: "Failed to list matches" });
  }
}

export async function getStadiums(req, res) {
  try {
    const stadiums = await firestoreService.getStadiums();
    return res.status(200).json(stadiums);
  } catch (error) {
    console.error('[dataController] Error in getStadiums:', error);
    return res.status(500).json({ error: "Failed to list stadiums" });
  }
}

export async function getStadiumDetails(req, res) {
  try {
    const { id } = req.query;
    if (!id) {
      return res.status(400).json({ error: "Stadium ID parameter is required" });
    }
    const stadium = await firestoreService.getStadium(id);
    if (!stadium) {
      return res.status(404).json({ error: "Stadium not found" });
    }
    return res.status(200).json(stadium);
  } catch (error) {
    console.error('[dataController] Error in getStadiumDetails:', error);
    return res.status(500).json({ error: "Failed to load stadium details" });
  }
}

export async function getCrowdStatus(req, res) {
  try {
    const { stadiumId } = req.body;
    if (!stadiumId) {
      return res.status(400).json({ error: "Stadium ID is required to get crowd status" });
    }

    const stadium = await firestoreService.getStadium(stadiumId);
    if (!stadium) {
      return res.status(404).json({ error: "Stadium not found" });
    }

    // Return gates and facilities statuses
    return res.status(200).json({
      stadiumId: stadium.id,
      gates: stadium.gates || [],
      facilities: stadium.facilities || []
    });
  } catch (error) {
    console.error('[dataController] Error fetching crowd status:', error);
    return res.status(500).json({ error: "Failed to fetch crowd density info" });
  }
}

export async function getActiveAlerts(req, res) {
  try {
    const { stadiumId } = req.body;
    if (!stadiumId) {
      return res.status(400).json({ error: "Stadium ID is required for fetching alerts" });
    }
    const alerts = await firestoreService.getAlerts(stadiumId);
    return res.status(200).json(alerts);
  } catch (error) {
    console.error('[dataController] Error in getActiveAlerts:', error);
    return res.status(500).json({ error: "Failed to fetch alerts" });
  }
}

export async function handleUserUpdate(req, res) {
  try {
    const { userId, context } = req.body;
    if (!userId || !context) {
      return res.status(400).json({ error: "User ID and context body are required" });
    }
    const saved = await firestoreService.saveUserContext(userId, context);
    if (saved) {
      return res.status(200).json({ status: "success", message: "User context updated" });
    } else {
      return res.status(500).json({ error: "Failed to persist user details" });
    }
  } catch (error) {
    console.error('[dataController] Error updating user settings:', error);
    return res.status(500).json({ error: "Internal server error saving settings" });
  }
}

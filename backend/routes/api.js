import express from 'express';
import { buildUnifiedContext } from '../controllers/contextController.js';
import { handleChat } from '../controllers/chatController.js';
import { handleNavigation } from '../controllers/navigationController.js';
import { handleVision } from '../controllers/visionController.js';
import { 
  getMatches, 
  getStadiums, 
  getStadiumDetails,
  getCrowdStatus, 
  getActiveAlerts, 
  handleUserUpdate 
} from '../controllers/dataController.js';
import { 
  validateChatPayload, 
  validateVisionPayload, 
  validateContextPayload 
} from '../utils/validator.js';

const router = express.Router();

// Context Builder API
router.post('/context', validateContextPayload, buildUnifiedContext);

// AI Decision Engine API (Chat & Assistant)
router.post('/chat', validateChatPayload, handleChat);

// Crowd-aware Navigation API
router.post('/navigation', handleNavigation);

// Vision Engine API (OCR & Sign Translation)
router.post('/vision', validateVisionPayload, handleVision);

// Infrastructure & Live Operations APIs
router.get('/match', getMatches);
router.get('/stadium', getStadiums);
router.get('/stadium/details', getStadiumDetails);
router.post('/crowd', getCrowdStatus);
router.post('/alerts', getActiveAlerts);
router.post('/user', handleUserUpdate);

export default router;

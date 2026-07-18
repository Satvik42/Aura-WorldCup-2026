import express from 'express';

/**
 * Basic input sanitization to strip HTML/Script tags
 * @param {string} val 
 * @returns {string}
 */
export function sanitizeString(val) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Validates request payload for /api/context
 */
export function validateContextPayload(req, res, next) {
  const { location, matchId, stadiumId, accessibility, preferences } = req.body;

  if (location) {
    if (typeof location.latitude === 'number' && isNaN(location.latitude)) {
      return res.status(400).json({ error: "Invalid latitude" });
    }
    if (typeof location.longitude === 'number' && isNaN(location.longitude)) {
      return res.status(400).json({ error: "Invalid longitude" });
    }
  }

  next();
}

/**
 * Validates request payload for /api/chat
 */
export function validateChatPayload(req, res, next) {
  const { message } = req.body;

  if (!message || typeof message !== 'string' || message.trim() === '') {
    return res.status(400).json({ error: "Message content is required" });
  }

  req.body.message = sanitizeString(message.trim());
  next();
}

/**
 * Validates request payload for /api/vision
 */
export function validateVisionPayload(req, res, next) {
  const { image } = req.body; // Expecting base64 string

  if (!image || typeof image !== 'string') {
    return res.status(400).json({ error: "Base64 image is required" });
  }

  next();
}

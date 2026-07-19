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
  const { image, context } = req.body;

  if (!image || typeof image !== 'string') {
    return res.status(400).json({ error: "Base64 image string is required." });
  }

  // 1. Extract MIME type and raw base64 data
  const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.*)$/);
  let mimeType = '';
  let base64Data = '';

  if (matches) {
    mimeType = matches[1];
    base64Data = matches[2];
  } else {
    base64Data = image;
  }

  if (!base64Data || base64Data.trim() === '') {
    return res.status(400).json({ error: "Invalid image format. Expected base64 encoded data." });
  }

  // 2. Size Validation: limit decoded buffer size to a max of 10MB
  const approximateSize = (base64Data.length * 3) / 4;
  const maxSizeBytes = 10 * 1024 * 1024; // 10MB limit
  if (approximateSize > maxSizeBytes) {
    return res.status(400).json({ error: "Image size exceeds the maximum limit of 10MB." });
  }

  // 3. Decode buffer
  let buffer;
  try {
    buffer = Buffer.from(base64Data, 'base64');
  } catch (err) {
    return res.status(400).json({ error: "Failed to decode base64 image data." });
  }

  if (buffer.length === 0) {
    return res.status(400).json({ error: "Empty image data." });
  }

  // 4. Detect MIME from magic bytes if not provided
  if (!mimeType) {
    mimeType = detectMimeFromMagicBytes(buffer);
  }

  // 5. Validate MIME type
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  if (!allowedMimeTypes.includes(mimeType)) {
    return res.status(400).json({ error: `Unsupported image type: ${mimeType || 'unknown'}. Allowed types are: JPEG, PNG, WEBP, HEIC/HEIF.` });
  }

  // 6. Verify Magic Bytes match the MIME type
  if (!verifyMagicBytes(buffer, mimeType)) {
    return res.status(400).json({ error: "Malicious upload detected. File content signature does not match image header." });
  }

  // 7. Sanitize context if provided
  if (context) {
    if (context.userId && typeof context.userId === 'string') {
      context.userId = sanitizeString(context.userId);
    }
    if (context.location && typeof context.location.name === 'string') {
      context.location.name = sanitizeString(context.location.name);
    }
  }

  // Attach pre-validated details for subsequent middleware/controller use
  req.validatedImage = {
    buffer,
    mimeType,
    base64Data
  };

  next();
}

/**
 * Detects MIME type using magic bytes for basic formats
 * @param {Buffer} buffer 
 * @returns {string}
 */
function detectMimeFromMagicBytes(buffer) {
  if (buffer.length < 4) return '';
  const hex = buffer.toString('hex', 0, 4).toUpperCase();
  
  if (hex === '89504E47') return 'image/png';
  if (hex.startsWith('FFD8')) return 'image/jpeg';
  if (hex === '52494646') return 'image/webp'; // RIFF
  
  if (buffer.length >= 12) {
    const ftyp = buffer.toString('utf8', 4, 8);
    if (ftyp === 'ftyp') {
      const type = buffer.toString('utf8', 8, 12);
      if (['heic', 'heix', 'hevc', 'mif1'].includes(type)) {
        return 'image/heic';
      }
    }
  }
  return '';
}

/**
 * Verifies magic bytes match target MIME type
 * @param {Buffer} buffer 
 * @param {string} mimeType 
 * @returns {boolean}
 */
function verifyMagicBytes(buffer, mimeType) {
  if (buffer.length < 2) return false;
  const hex = buffer.toString('hex', 0, 4).toUpperCase();

  if (mimeType === 'image/png') {
    return hex === '89504E47';
  }
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return hex.startsWith('FFD8');
  }
  if (mimeType === 'image/webp') {
    return hex === '52494646' && buffer.toString('utf8', 8, 12) === 'WEBP'; // RIFF + WEBP
  }
  if (mimeType === 'image/heic' || mimeType === 'image/heif') {
    if (buffer.length < 12) return false;
    const ftyp = buffer.toString('utf8', 4, 8);
    return ftyp === 'ftyp';
  }
  return false;
}

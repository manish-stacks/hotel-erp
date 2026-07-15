// src/utils/upload.js
// Saves a base64 data-URL (from the frontend) to disk as a compressed JPEG
// and returns its public /uploads/... path. If the value is already a plain
// URL/path (not a data URL) it is returned unchanged.

const path  = require('path');
const fs    = require('fs');
const sharp = require('sharp');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

/**
 * @param {string} dataUrl  e.g. "data:image/png;base64,AAAA..."
 * @param {string} subdir   folder under /uploads (e.g. "guest-ids")
 * @returns {Promise<string|null>} public path like "/uploads/guest-ids/xyz.jpg"
 */
async function saveDataUrl(dataUrl, subdir = 'misc') {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:')) return dataUrl; // already a stored path/URL

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;

  const buffer = Buffer.from(match[2], 'base64');
  const dir    = path.join(UPLOAD_DIR, subdir);
  fs.mkdirSync(dir, { recursive: true });

  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await sharp(buffer)
    .rotate()                                            // respect EXIF orientation
    .resize({ width: 1280, withoutEnlargement: true })   // cap size
    .jpeg({ quality: 78 })
    .toFile(path.join(dir, filename));

  return `/uploads/${subdir}/${filename}`;
}

module.exports = { saveDataUrl };

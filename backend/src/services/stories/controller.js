const { v4: uuidv4 } = require('uuid');
const db = require('../../config/database');
const { haversineKm } = require('../../utils/geo');

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

function createStory(req, res) {
  if (!req.file) return res.status(400).json({ error: 'media file is required' });
  const lat = parseFloat(req.body.latitude);
  const lng = parseFloat(req.body.longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: 'latitude and longitude are required' });
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates' });
  }

  const mediaUrl = `/uploads/${req.file.filename}`;
  const mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  const id = uuidv4();
  const now = Date.now();

  db.prepare(
    `INSERT INTO stories (id, user_id, media_url, media_type, caption, latitude, longitude, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, req.user.id, mediaUrl, mediaType, req.body.caption || null, lat, lng, now, now + STORY_TTL_MS);

  res.status(201).json({ story: db.prepare('SELECT * FROM stories WHERE id = ?').get(id) });
}

function nearbyStories(req, res) {
  const lat = parseFloat(req.query.latitude);
  const lng = parseFloat(req.query.longitude);
  const radiusKm = Math.min(parseFloat(req.query.radius) || 10, 200);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ error: 'latitude and longitude query params are required' });
  }

  const now = Date.now();
  // bounding box pre-filter
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));

  const candidates = db
    .prepare(
      `SELECT s.*, u.username, u.display_name, u.avatar_url
       FROM stories s INNER JOIN users u ON u.id = s.user_id
       WHERE s.expires_at > ?
         AND s.latitude BETWEEN ? AND ?
         AND s.longitude BETWEEN ? AND ?
       ORDER BY s.created_at DESC`,
    )
    .all(now, lat - latDelta, lat + latDelta, lng - lngDelta, lng + lngDelta);

  const stories = candidates
    .map((s) => ({ ...s, distanceKm: haversineKm(lat, lng, s.latitude, s.longitude) }))
    .filter((s) => s.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({ stories });
}

function myStories(req, res) {
  const stories = db
    .prepare('SELECT * FROM stories WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC')
    .all(req.user.id, Date.now());
  res.json({ stories });
}

function getUserStories(req, res) {
  const stories = db
    .prepare(
      `SELECT s.*, u.username, u.display_name FROM stories s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.user_id = ? AND s.expires_at > ?
       ORDER BY s.created_at DESC`,
    )
    .all(req.params.userId, Date.now());
  res.json({ stories });
}

function deleteStory(req, res) {
  const story = db.prepare('SELECT * FROM stories WHERE id = ?').get(req.params.id);
  if (!story) return res.status(404).json({ error: 'Story not found' });
  if (story.user_id !== req.user.id) return res.status(403).json({ error: 'Not your story' });
  db.prepare('DELETE FROM stories WHERE id = ?').run(req.params.id);
  res.status(204).end();
}

module.exports = { createStory, nearbyStories, myStories, getUserStories, deleteStory };

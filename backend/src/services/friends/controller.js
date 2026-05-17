const { v4: uuidv4 } = require('uuid');
const db = require('../../config/database');
const { publicUser } = require('../users/controller');

function sendRequest(req, res) {
  const { userId } = req.body || {};
  if (!userId) return res.status(400).json({ error: 'userId is required' });
  if (userId === req.user.id) return res.status(400).json({ error: 'Cannot friend yourself' });

  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const existing = db
    .prepare(
      `SELECT * FROM friendships WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    )
    .get(req.user.id, userId, userId, req.user.id);
  if (existing) return res.status(409).json({ error: 'Friendship already exists', friendship: existing });

  const id = uuidv4();
  db.prepare(
    `INSERT INTO friendships (id, requester_id, addressee_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)`,
  ).run(id, req.user.id, userId, Date.now());

  res.status(201).json({ friendship: db.prepare('SELECT * FROM friendships WHERE id = ?').get(id) });
}

function respond(req, res) {
  const { action } = req.body || {};
  if (!['accept', 'decline'].includes(action)) return res.status(400).json({ error: 'action must be accept or decline' });

  const friendship = db.prepare('SELECT * FROM friendships WHERE id = ?').get(req.params.id);
  if (!friendship) return res.status(404).json({ error: 'Friendship not found' });
  if (friendship.addressee_id !== req.user.id) return res.status(403).json({ error: 'Only the addressee can respond' });
  if (friendship.status !== 'pending') return res.status(400).json({ error: 'Already responded' });

  const status = action === 'accept' ? 'accepted' : 'declined';
  db.prepare('UPDATE friendships SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ friendship: { ...friendship, status } });
}

function listFriends(req, res) {
  const rows = db
    .prepare(
      `SELECT u.* FROM users u
       INNER JOIN friendships f
         ON ((f.requester_id = u.id AND f.addressee_id = ?) OR (f.addressee_id = u.id AND f.requester_id = ?))
       WHERE f.status = 'accepted'`,
    )
    .all(req.user.id, req.user.id);
  res.json({ friends: rows.map(publicUser) });
}

function listPending(req, res) {
  const incoming = db
    .prepare(
      `SELECT f.*, u.username, u.display_name, u.avatar_url FROM friendships f
       INNER JOIN users u ON u.id = f.requester_id
       WHERE f.addressee_id = ? AND f.status = 'pending'`,
    )
    .all(req.user.id);
  const outgoing = db
    .prepare(
      `SELECT f.*, u.username, u.display_name, u.avatar_url FROM friendships f
       INNER JOIN users u ON u.id = f.addressee_id
       WHERE f.requester_id = ? AND f.status = 'pending'`,
    )
    .all(req.user.id);
  res.json({ incoming, outgoing });
}

function removeFriend(req, res) {
  const info = db
    .prepare(
      `DELETE FROM friendships
       WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    )
    .run(req.user.id, req.params.userId, req.params.userId, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Friendship not found' });
  res.status(204).end();
}

module.exports = { sendRequest, respond, listFriends, listPending, removeFriend };

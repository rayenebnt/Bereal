const { v4: uuidv4 } = require('uuid');
const db = require('../../config/database');

function ensureParticipant(conversationId, userId) {
  return db
    .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
    .get(conversationId, userId);
}

function getOrCreateDirectConversation(meId, otherId) {
  const row = db
    .prepare(
      `SELECT c.id FROM conversations c
       INNER JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
       INNER JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
       WHERE c.is_group = 0
       LIMIT 1`,
    )
    .get(meId, otherId);
  if (row) return row.id;

  const id = uuidv4();
  const now = Date.now();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO conversations (id, name, is_group, created_by, created_at) VALUES (?, NULL, 0, ?, ?)`,
    ).run(id, meId, now);
    db.prepare(`INSERT INTO conversation_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)`).run(
      id,
      meId,
      now,
    );
    db.prepare(`INSERT INTO conversation_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)`).run(
      id,
      otherId,
      now,
    );
  });
  tx();
  return id;
}

function createGroup(req, res) {
  const { name, participantIds } = req.body || {};
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds must be a non-empty array' });
  }

  const unique = [...new Set([req.user.id, ...participantIds])];
  const placeholders = unique.map(() => '?').join(',');
  const found = db.prepare(`SELECT id FROM users WHERE id IN (${placeholders})`).all(...unique);
  if (found.length !== unique.length) return res.status(400).json({ error: 'One or more users not found' });

  const id = uuidv4();
  const now = Date.now();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO conversations (id, name, is_group, created_by, created_at) VALUES (?, ?, 1, ?, ?)`,
    ).run(id, name || 'Group', req.user.id, now);
    const ins = db.prepare(
      `INSERT INTO conversation_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)`,
    );
    for (const uid of unique) ins.run(id, uid, now);
  });
  tx();

  res.status(201).json({ conversation: db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) });
}

function listConversations(req, res) {
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_at,
              (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_content
       FROM conversations c
       INNER JOIN conversation_participants p ON p.conversation_id = c.id
       WHERE p.user_id = ?
       ORDER BY COALESCE(last_at, c.created_at) DESC`,
    )
    .all(req.user.id);

  const enriched = rows.map((conv) => {
    const participants = db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.avatar_url
         FROM users u INNER JOIN conversation_participants p ON p.user_id = u.id
         WHERE p.conversation_id = ?`,
      )
      .all(conv.id);
    return { ...conv, participants };
  });

  res.json({ conversations: enriched });
}

function getConversation(req, res) {
  if (!ensureParticipant(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Not a participant' });
  }
  const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  const participants = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.avatar_url
       FROM users u INNER JOIN conversation_participants p ON p.user_id = u.id
       WHERE p.conversation_id = ?`,
    )
    .all(conv.id);
  res.json({ conversation: { ...conv, participants } });
}

function listMessages(req, res) {
  if (!ensureParticipant(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Not a participant' });
  }
  const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
  const messages = db
    .prepare(
      `SELECT m.*, u.username, u.display_name
       FROM messages m INNER JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC
       LIMIT ?`,
    )
    .all(req.params.id, limit);
  res.json({ messages });
}

function sendToConversation(req, res) {
  const { content } = req.body || {};
  if (!ensureParticipant(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Not a participant' });
  }
  if (!content && !req.file) return res.status(400).json({ error: 'content or media is required' });

  let mediaUrl = null;
  let mediaType = null;
  if (req.file) {
    mediaUrl = `/uploads/${req.file.filename}`;
    mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  }

  const id = uuidv4();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, sender_id, content, media_url, media_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, req.params.id, req.user.id, content || null, mediaUrl, mediaType, Date.now());

  const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
  res.status(201).json({ message });
}

function sendDirect(req, res) {
  const { recipientId, content } = req.body || {};
  if (!recipientId) return res.status(400).json({ error: 'recipientId is required' });
  if (recipientId === req.user.id) return res.status(400).json({ error: 'Cannot DM yourself' });
  if (!content && !req.file) return res.status(400).json({ error: 'content or media is required' });

  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(recipientId);
  if (!target) return res.status(404).json({ error: 'Recipient not found' });

  const convId = getOrCreateDirectConversation(req.user.id, recipientId);

  let mediaUrl = null;
  let mediaType = null;
  if (req.file) {
    mediaUrl = `/uploads/${req.file.filename}`;
    mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  }

  const id = uuidv4();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, sender_id, content, media_url, media_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, convId, req.user.id, content || null, mediaUrl, mediaType, Date.now());

  res.status(201).json({
    conversationId: convId,
    message: db.prepare('SELECT * FROM messages WHERE id = ?').get(id),
  });
}

function broadcast(req, res) {
  const { recipientIds, content } = req.body || {};
  const ids = Array.isArray(recipientIds) ? recipientIds : (recipientIds || '').toString().split(',').filter(Boolean);
  if (ids.length === 0) return res.status(400).json({ error: 'recipientIds is required' });
  if (!content && !req.file) return res.status(400).json({ error: 'content or media is required' });

  let mediaUrl = null;
  let mediaType = null;
  if (req.file) {
    mediaUrl = `/uploads/${req.file.filename}`;
    mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  }

  const delivered = [];
  for (const rid of ids) {
    if (rid === req.user.id) continue;
    const target = db.prepare('SELECT id FROM users WHERE id = ?').get(rid);
    if (!target) continue;
    const convId = getOrCreateDirectConversation(req.user.id, rid);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, content, media_url, media_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, convId, req.user.id, content || null, mediaUrl, mediaType, Date.now());
    delivered.push({ recipientId: rid, conversationId: convId, messageId: id });
  }
  res.status(201).json({ delivered });
}

module.exports = {
  createGroup,
  listConversations,
  getConversation,
  listMessages,
  sendToConversation,
  sendDirect,
  broadcast,
};

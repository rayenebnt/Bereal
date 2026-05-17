const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/database');
const { sign } = require('../../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName: u.display_name,
    bio: u.bio,
    avatarUrl: u.avatar_url,
    createdAt: u.created_at,
  };
}

async function register(req, res) {
  const { email, username, password, displayName } = req.body || {};
  if (!email || !username || !password) {
    return res.status(400).json({ error: 'email, username and password are required' });
  }
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (password.length < 6) return res.status(400).json({ error: 'Password too short (min 6 chars)' });

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
    .get(email.toLowerCase(), username.toLowerCase());
  if (existing) return res.status(409).json({ error: 'Email or username already used' });

  const id = uuidv4();
  const passwordHash = await bcrypt.hash(password, 10);
  const now = Date.now();

  db.prepare(`
    INSERT INTO users (id, email, username, password_hash, display_name, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, email.toLowerCase(), username.toLowerCase(), passwordHash, displayName || username, now, now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const token = sign({ sub: user.id, email: user.email });
  res.status(201).json({ user: publicUser(user), token });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password are required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = sign({ sub: user.id, email: user.email });
  res.json({ user: publicUser(user), token });
}

function me(req, res) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user) });
}

function getUser(req, res) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user) });
}

function listUsers(req, res) {
  const q = (req.query.q || '').toString().toLowerCase().trim();
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);

  let rows;
  if (q) {
    const like = `%${q}%`;
    rows = db
      .prepare(
        `SELECT * FROM users WHERE LOWER(email) LIKE ? OR LOWER(username) LIKE ? OR LOWER(display_name) LIKE ? ORDER BY username LIMIT ?`,
      )
      .all(like, like, like, limit);
  } else {
    rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT ?').all(limit);
  }
  res.json({ users: rows.map(publicUser) });
}

function searchUsers(req, res) {
  const { email, id, username } = req.query;
  if (!email && !id && !username) {
    return res.status(400).json({ error: 'Provide email, id, or username' });
  }
  let user;
  if (id) user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  else if (email) user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
  else if (username) user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).toLowerCase());

  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(user) });
}

async function updateUser(req, res) {
  if (req.user.id !== req.params.id) {
    return res.status(403).json({ error: 'You can only update your own profile' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { displayName, bio, avatarUrl, password } = req.body || {};
  const updates = [];
  const values = [];
  if (displayName !== undefined) {
    updates.push('display_name = ?');
    values.push(displayName);
  }
  if (bio !== undefined) {
    updates.push('bio = ?');
    values.push(bio);
  }
  if (avatarUrl !== undefined) {
    updates.push('avatar_url = ?');
    values.push(avatarUrl);
  }
  if (password) {
    if (password.length < 6) return res.status(400).json({ error: 'Password too short' });
    updates.push('password_hash = ?');
    values.push(await bcrypt.hash(password, 10));
  }
  if (updates.length === 0) return res.status(400).json({ error: 'Nothing to update' });

  updates.push('updated_at = ?');
  values.push(Date.now());
  values.push(req.params.id);

  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  res.json({ user: publicUser(updated) });
}

function deleteUser(req, res) {
  if (req.user.id !== req.params.id) {
    return res.status(403).json({ error: 'You can only delete your own account' });
  }
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'User not found' });
  res.status(204).end();
}

module.exports = {
  register,
  login,
  me,
  getUser,
  listUsers,
  searchUsers,
  updateUser,
  deleteUser,
  publicUser,
};

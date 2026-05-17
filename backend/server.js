require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const userRoutes = require('./src/services/users/routes');
const friendRoutes = require('./src/services/friends/routes');
const messageRoutes = require('./src/services/messages/routes');
const storyRoutes = require('./src/services/stories/routes');
const { UPLOAD_DIR } = require('./src/middleware/upload');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

app.get('/', (req, res) => {
  res.json({
    name: 'Snapshoot API',
    version: '1.0.0',
    endpoints: {
      users: '/api/users',
      friends: '/api/friends',
      messages: '/api/messages',
      stories: '/api/stories',
      health: '/health',
    },
  });
});

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: Date.now() }));

app.use('/api/users', userRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/stories', storyRoutes);

app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('Unsupported media type')) {
    return res.status(415).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Snapshoot API listening on http://localhost:${PORT}`);
  });
}

module.exports = app;

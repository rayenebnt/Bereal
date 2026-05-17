const express = require('express');
const router = express.Router();
const { authRequired } = require('../../middleware/auth');
const { upload } = require('../../middleware/upload');
const c = require('./controller');

router.use(authRequired);

router.get('/nearby', c.nearbyStories);
router.get('/me', c.myStories);
router.get('/user/:userId', c.getUserStories);
router.post('/', upload.single('media'), c.createStory);
router.delete('/:id', c.deleteStory);

module.exports = router;

const express = require('express');
const router = express.Router();
const { authRequired } = require('../../middleware/auth');
const { upload } = require('../../middleware/upload');
const c = require('./controller');

router.use(authRequired);

router.get('/conversations', c.listConversations);
router.post('/conversations', c.createGroup);
router.get('/conversations/:id', c.getConversation);
router.get('/conversations/:id/messages', c.listMessages);
router.post('/conversations/:id/messages', upload.single('media'), c.sendToConversation);

router.post('/direct', upload.single('media'), c.sendDirect);
router.post('/broadcast', upload.single('media'), c.broadcast);

module.exports = router;

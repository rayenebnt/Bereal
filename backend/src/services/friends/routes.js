const express = require('express');
const router = express.Router();
const { authRequired } = require('../../middleware/auth');
const c = require('./controller');

router.use(authRequired);

router.get('/', c.listFriends);
router.get('/pending', c.listPending);
router.post('/requests', c.sendRequest);
router.post('/requests/:id/respond', c.respond);
router.delete('/:userId', c.removeFriend);

module.exports = router;

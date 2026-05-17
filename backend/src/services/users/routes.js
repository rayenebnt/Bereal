const express = require('express');
const router = express.Router();
const { authRequired } = require('../../middleware/auth');
const c = require('./controller');

router.post('/register', c.register);
router.post('/login', c.login);

router.get('/me', authRequired, c.me);
router.get('/search', authRequired, c.searchUsers);
router.get('/', authRequired, c.listUsers);
router.get('/:id', authRequired, c.getUser);
router.put('/:id', authRequired, c.updateUser);
router.delete('/:id', authRequired, c.deleteUser);

module.exports = router;

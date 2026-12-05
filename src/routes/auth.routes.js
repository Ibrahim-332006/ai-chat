const { Router } = require('express');
const c = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.post('/register', c.register);
router.post('/login', c.login);
router.post('/logout', requireAuth, c.logout);
router.get('/me', requireAuth, c.me);
router.patch('/me', requireAuth, c.updateMe);

module.exports = router;

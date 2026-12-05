const { Router } = require('express');
const { postChat, postChatStream } = require('../controllers/chat.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.use(requireAuth);

router.post('/', postChat);
router.post('/stream', postChatStream);

module.exports = router;

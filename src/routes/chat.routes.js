const { Router } = require('express');
const { postChat, postChatStream } = require('../controllers/chat.controller');

const router = Router();
router.post('/', postChat);
router.post('/stream', postChatStream);

module.exports = router;

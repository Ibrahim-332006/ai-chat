const { Router } = require('express');
const c = require('../controllers/conversations.controller');

const router = Router();

router.post('/', c.createConversation);
router.get('/', c.listConversations);
router.get('/:id', c.getConversation);
router.delete('/:id', c.deleteConversation);
router.post('/:id/messages', c.postMessage);
router.post('/:id/messages/stream', c.postMessageStream);

module.exports = router;

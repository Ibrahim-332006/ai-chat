const { Router } = require('express');
const c = require('../controllers/conversations.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.use(requireAuth);

router.post('/', c.createConversation);
router.get('/', c.listConversations);
router.get('/:id', c.getConversation);
router.delete('/:id', c.deleteConversation);
router.patch('/:id', c.renameConversation);
router.post('/:id/messages', c.postMessage);
router.post('/:id/regenerate/stream', c.regenerateStream);
router.post('/:id/messages/stream', c.postMessageStream);

module.exports = router;

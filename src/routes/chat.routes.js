const { Router } = require('express');
const { postChat } = require('../controllers/chat.controller');

const router = Router();
router.post('/', postChat);

module.exports = router;
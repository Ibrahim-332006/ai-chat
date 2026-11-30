const { askAI } = require('../ai');
const { HttpError } = require('../middleware/errors');

async function postChat(req, res) {
    const message = String(req.body?.message ?? '').trim();

    if (!message) throw new HttpError(400, 'message is required');
    if (message.length > 2000) throw new HttpError(400, 'message is too long (max 2000)');

    const reply = await askAI([{ role: 'user', content: message }]);
    res.json({ reply });
}

module.exports = { postChat };
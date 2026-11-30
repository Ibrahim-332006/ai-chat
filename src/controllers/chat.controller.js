const { askAI } = require('../ai');
const { HttpError } = require('../middleware/errors');

async function postChat(req, res) {
    const message = String(req.body?.message ?? '').trim();

    if (!message) throw new HttpError(400, 'message is required');
    if (message.length > 2000) throw new HttpError(400, 'message is too long (max 2000)');

    const reply = await askAI([{ role: 'user', content: message }]);
    res.json({ reply });
}

async function postChatStream(req, res) {
    const message = String(req.body?.message ?? '').trim();

    if (!message) throw new HttpError(400, 'message is required');
    if (message.length > 2000) throw new HttpError(400, 'message is too long (max 2000)');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    const stream = await askAI([{ role: 'user', content: message }], { stream: true });
    for await (const chunk of stream) {
        res.write(chunk);
    }
    res.end();
}

module.exports = { postChat, postChatStream };
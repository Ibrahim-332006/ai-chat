const { askAI, streamAI } = require('../ai');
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

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    try {
        for await (const text of streamAI([{ role: 'user', content: message }], controller.signal)) {
            send('text', { text });
        }
        send('done', {});
    } catch (err) {
        if (!controller.signal.aborted) {
            send('error', { message: err.apiMessage || err.message });
        }
    } finally {
        res.end();
    }
}

module.exports = { postChat, postChatStream };
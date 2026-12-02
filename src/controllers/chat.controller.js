const { askAI, streamAI } = require('../ai');
const { parseMessage, openSse } = require('./shared');

async function postChat(req, res) {
    const message = parseMessage(req.body);
    const reply = await askAI([{ role: 'user', content: message }]);
    res.json({ reply });
}

async function postChatStream(req, res) {
    const message = parseMessage(req.body);
    const sse = openSse(res);

    try {
        for await (const text of streamAI([{ role: 'user', content: message }], sse.signal)) {
            sse.send('text', { text });
        }
        sse.send('done', {});
    } catch (err) {
        sse.sendError(err);
    } finally {
        sse.close();
    }
}

module.exports = { postChat, postChatStream };

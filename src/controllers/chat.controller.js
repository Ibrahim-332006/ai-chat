const { z } = require('zod');
const { askAI, streamAI } = require('../ai');
const { HttpError } = require('../middleware/errors');

const chatSchema = z.object({
    message: z
        .string({
            required_error: 'message is required',
            invalid_type_error: 'message must be a string',
        })
        .trim()
        .min(1, 'message is required')
        .max(2000, 'message is too long (max 2000)'),
});

function parseBody(body) {
    const result = chatSchema.safeParse(body);
    if (!result.success) {
        throw new HttpError(400, result.error.issues[0].message);
    }
    return result.data;
}

async function postChat(req, res) {
    const { message } = parseBody(req.body);
    const reply = await askAI([{ role: 'user', content: message }]);
    res.json({ reply });
}

async function postChatStream(req, res) {
    const { message } = parseBody(req.body);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // critical behind nginx/proxies
    res.flushHeaders();

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    // Heartbeat keeps the connection alive through proxies
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

    try {
        for await (const text of streamAI(
            [{ role: 'user', content: message }],
            controller.signal
        )) {
            send('text', { text });
        }
        send('done', {});
    } catch (err) {
        if (!controller.signal.aborted) {
            console.error('Stream error:', err);
            send('error', { message: 'AI service error' });
        }
    } finally {
        clearInterval(heartbeat);
        res.end();
    }
}

module.exports = { postChat, postChatStream };

const { z } = require('zod');
const { HttpError } = require('../middleware/errors');
const logger = require('../logger');

const messageSchema = z.object({
    message: z
        .string({
            required_error: 'message is required',
            invalid_type_error: 'message must be a string',
        })
        .trim()
        .min(1, 'message is required')
        .max(2000, 'message is too long (max 2000)'),
});

function parseMessage(body) {
    const result = messageSchema.safeParse(body);
    if (!result.success) {
        throw new HttpError(400, result.error.issues[0].message);
    }
    return result.data.message;
}

// Opens an SSE response and returns helpers. The caller must call close() when done.
function openSse(res) {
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

    const sendError = (err) => {
        if (controller.signal.aborted) return;
        logger.error('stream error', { err });
        send('error', { message: 'AI service error' });
    };

    const close = () => {
        clearInterval(heartbeat);
        res.end();
    };

    return { signal: controller.signal, send, sendError, close };
}

module.exports = { parseMessage, openSse };

const { z } = require('zod');
const { HttpError } = require('../middleware/errors');
const logger = require('../logger');

const messageSchema = z.object({
    message: z
        // zod 4: one `error` replaces required_error / invalid_type_error
        .string({
            error: (issue) =>
                issue.input === undefined ? 'message is required' : 'message must be a string',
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

const MAX_ATTACHMENTS = 4;

// A new message: text, files (ids from POST /api/attachments), or both
const sendSchema = z.object({
    message: z
        .string({ error: 'message must be a string' })
        .trim()
        .max(2000, 'message is too long (max 2000)')
        .default(''),
    attachmentIds: z
        .array(z.string({ error: 'attachmentIds must be a list of ids' }), {
            error: 'attachmentIds must be a list of ids',
        })
        .max(MAX_ATTACHMENTS, `too many attachments (max ${MAX_ATTACHMENTS})`)
        .default([]),
});

function parseSend(body) {
    const result = sendSchema.safeParse(body ?? {});
    if (!result.success) {
        throw new HttpError(400, result.error.issues[0].message);
    }
    const { message, attachmentIds } = result.data;
    if (!message && attachmentIds.length === 0) {
        throw new HttpError(400, 'message is required');
    }
    return { message, attachmentIds: [...new Set(attachmentIds)] };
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

module.exports = { parseMessage, parseSend, openSse };

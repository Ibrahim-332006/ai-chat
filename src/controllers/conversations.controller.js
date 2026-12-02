const { askAI, streamAI } = require('../ai');
const { HttpError } = require('../middleware/errors');
const store = require('../store/conversations');

const MAX_HISTORY = 20; // last N messages sent to the model

function readMessage(req) {
    const message = String(req.body?.message ?? '').trim();
    if (!message) throw new HttpError(400, 'message is required');
    if (message.length > 2000) throw new HttpError(400, 'message is too long (max 2000)');
    return message;
}

function findOr404(id) {
    const conversation = store.get(id);
    if (!conversation) throw new HttpError(404, 'conversation not found');
    return conversation;
}

// History (trimmed) + the new message. The API requires the first message to be from the user.
function buildContext(conversation, message) {
    const history = conversation.messages.slice(-MAX_HISTORY);
    while (history.length && history[0].role !== 'user') history.shift();
    return [
        ...history.map(({ role, content }) => ({ role, content })),
        { role: 'user', content: message },
    ];
}

function createConversation(req, res) {
    res.status(201).json(store.create());
}

function listConversations(req, res) {
    res.json({ conversations: store.list() });
}

function getConversation(req, res) {
    res.json(findOr404(req.params.id));
}

function deleteConversation(req, res) {
    findOr404(req.params.id);
    store.remove(req.params.id);
    res.status(204).end();
}

async function postMessage(req, res) {
    const conversation = findOr404(req.params.id);
    const message = readMessage(req);

    const reply = await askAI(buildContext(conversation, message));
    store.addExchange(conversation.id, message, reply);

    res.json({ reply });
}

async function postMessageStream(req, res) {
    const conversation = findOr404(req.params.id);
    const message = readMessage(req);
    const context = buildContext(conversation, message);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const controller = new AbortController();
    res.on('close', () => controller.abort());

    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    try {
        let full = '';
        for await (const text of streamAI(context, controller.signal)) {
            full += text;
            send('text', { text });
        }
        // Save only if the reply completed (nothing is saved on error or disconnect)
        store.addExchange(conversation.id, message, full);
        send('done', {});
    } catch (err) {
        if (!controller.signal.aborted) {
            send('error', { message: err.apiMessage || err.message });
        }
    } finally {
        res.end();
    }
}

module.exports = {
    createConversation,
    listConversations,
    getConversation,
    deleteConversation,
    postMessage,
    postMessageStream,
};

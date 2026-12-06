const { askAI, streamAI } = require('../ai');
const { HttpError } = require('../middleware/errors');
const store = require('../store/conversations');
const users = require('../store/users');
const { parseMessage, openSse } = require('./shared');

const MAX_HISTORY = 20; // last N messages sent to the model

function findOr404(id, userId) {
    const conversation = store.get(id, userId);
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
    res.status(201).json(store.create(req.user.id));
}

function listConversations(req, res) {
    res.json({ conversations: store.list(req.user.id) });
}

function getConversation(req, res) {
    res.json(findOr404(req.params.id, req.user.id));
}

function deleteConversation(req, res) {
    findOr404(req.params.id, req.user.id);
    store.remove(req.params.id, req.user.id);
    res.status(204).end();
}

function renameConversation(req, res) {
    findOr404(req.params.id, req.user.id);

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) throw new HttpError(400, 'title is required');
    if (title.length > 100) throw new HttpError(400, 'title is too long (max 100)');

    store.rename(req.params.id, req.user.id, title);
    res.json(findOr404(req.params.id, req.user.id));
}

async function postMessage(req, res) {
    const conversation = findOr404(req.params.id, req.user.id);
    const message = parseMessage(req.body);
    const instructions = users.getInstructions(req.user.id);

    const reply = await askAI(buildContext(conversation, message), { instructions });
    store.addExchange(conversation.id, req.user.id, message, reply);

    res.json({ reply });
}

async function postMessageStream(req, res) {
    const conversation = findOr404(req.params.id, req.user.id);
    const message = parseMessage(req.body);
    const context = buildContext(conversation, message);
    const instructions = users.getInstructions(req.user.id);
    const sse = openSse(res);

    try {
        let full = '';
        for await (const text of streamAI(context, sse.signal, { instructions })) {
            full += text;
            sse.send('text', { text });
        }
        // The client stopped the reply: save nothing
        if (sse.signal.aborted) return;
        // Save only if the reply completed (nothing is saved on error or disconnect)
        store.addExchange(conversation.id, req.user.id, message, full);
        sse.send('done', {});
    } catch (err) {
        sse.sendError(err);
    } finally {
        sse.close();
    }
}

// Answers the last user message again. With a `message` in the body, that message is
// edited first. The old exchange is only replaced when the new reply is complete.
async function regenerateStream(req, res) {
    const conversation = findOr404(req.params.id, req.user.id);
    const { messages } = conversation;
    const last = messages.at(-1);
    const previous = messages.at(-2);
    if (last?.role !== 'assistant' || previous?.role !== 'user') {
        throw new HttpError(409, 'nothing to regenerate');
    }

    const message = req.body?.message === undefined ? previous.content : parseMessage(req.body);
    const context = buildContext({ ...conversation, messages: messages.slice(0, -2) }, message);
    const instructions = users.getInstructions(req.user.id);
    const sse = openSse(res);

    try {
        let full = '';
        for await (const text of streamAI(context, sse.signal, { instructions })) {
            full += text;
            sse.send('text', { text });
        }
        // The client stopped the reply: keep the old exchange
        if (sse.signal.aborted) return;
        store.replaceLastExchange(conversation.id, req.user.id, message, full);
        sse.send('done', {});
    } catch (err) {
        sse.sendError(err);
    } finally {
        sse.close();
    }
}

module.exports = {
    createConversation,
    listConversations,
    getConversation,
    deleteConversation,
    renameConversation,
    postMessage,
    postMessageStream,
    regenerateStream,
};

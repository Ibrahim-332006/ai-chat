const { askAI, streamEvents } = require('../ai');
const { HttpError } = require('../middleware/errors');
const store = require('../store/conversations');
const users = require('../store/users');
const attachments = require('../store/attachments');
const { parseMessage, parseSend, openSse, pipeReply, parseMode } = require('./shared');

const MAX_HISTORY = 20; // last N messages sent to the model

function findOr404(id, userId) {
    const conversation = store.get(id, userId);
    if (!conversation) throw new HttpError(404, 'conversation not found');
    return conversation;
}

// Reads the saved files of a message (files that no longer exist are skipped)
function loadFiles(list, userId) {
    return (list ?? []).map((file) => attachments.get(file.id, userId)).filter(Boolean);
}

// The files a new message wants to send: they must be the user's and not sent yet
function findFilesOr400(ids, userId) {
    const files = attachments.findUnsent(ids, userId);
    if (!files) throw new HttpError(400, 'attachment not found or already sent');
    return files;
}

// History (trimmed) + the new message. The API requires the first message to be from the user.
// A message with files gets a `files` list; src/ai.js turns it into what the provider accepts.
function buildContext(conversation, userId, message, files = []) {
    const history = conversation.messages.slice(-MAX_HISTORY);
    while (history.length && history[0].role !== 'user') history.shift();

    const last = { role: 'user', content: message };
    if (files.length) last.files = files;
    return [
        ...history.map(({ role, content, attachments: saved }) => {
            const old = loadFiles(saved, userId);
            return old.length ? { role, content, files: old } : { role, content };
        }),
        last,
    ];
}

function createConversation(req, res) {
    const mode = parseMode(req.body?.mode);
    res.status(201).json(store.create(req.user.id, mode));
}

function listConversations(req, res) {
    const mode = parseMode(req.query.mode);
    res.json({ conversations: store.list(req.user.id, mode) });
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
    const { message, attachmentIds } = parseSend(req.body);
    const files = findFilesOr400(attachmentIds, req.user.id);
    const instructions = users.getInstructions(req.user.id, conversation.mode);

    const context = buildContext(conversation, req.user.id, message, files);
    const reply = await askAI(context, { instructions });
    store.addExchange(conversation.id, req.user.id, message, reply, files);

    res.json({ reply });
}

async function postMessageStream(req, res) {
    const conversation = findOr404(req.params.id, req.user.id);
    const { message, attachmentIds } = parseSend(req.body);
    const files = findFilesOr400(attachmentIds, req.user.id);
    const context = buildContext(conversation, req.user.id, message, files);
    const instructions = users.getInstructions(req.user.id, conversation.mode);
    const sse = openSse(res);

    try {
        const full = await pipeReply(sse, streamEvents(context, sse.signal, { instructions }));
        // The client stopped the reply: save nothing
        if (full === null || sse.signal.aborted) return;
        // Save only if the reply completed (nothing is saved on error or disconnect)
        store.addExchange(conversation.id, req.user.id, message, full, files);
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
    // The files of the last message are sent again (an edit only changes its text)
    const files = loadFiles(previous.attachments, req.user.id);
    const context = buildContext(
        { ...conversation, messages: messages.slice(0, -2) },
        req.user.id,
        message,
        files
    );
    const instructions = users.getInstructions(req.user.id, conversation.mode);
    const sse = openSse(res);

    try {
        const full = await pipeReply(sse, streamEvents(context, sse.signal, { instructions }));
        // The client stopped the reply: keep the old exchange
        if (full === null || sse.signal.aborted) return;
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

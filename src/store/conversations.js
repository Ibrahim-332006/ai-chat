const { randomUUID } = require('node:crypto');
const db = require('../db');
const attachments = require('./attachments');

const insertConversation = db.prepare(
    'INSERT INTO conversations (id, user_id, mode, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
);
const selectConversation = db.prepare(
    'SELECT id, mode, title, created_at, updated_at FROM conversations WHERE id = ? AND user_id = ?'
);
const selectMessages = db.prepare(
    'SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id'
);
const selectList = db.prepare(`
    SELECT c.id, c.mode, c.title, c.created_at, c.updated_at, COUNT(m.id) AS message_count
    FROM conversations c
    LEFT JOIN messages m ON m.conversation_id = c.id
    WHERE c.user_id = ? AND c.mode = ?
    GROUP BY c.id
    ORDER BY c.updated_at DESC
`);
const deleteConversation = db.prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?');
const countMessages = db.prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ?');
const insertMessage = db.prepare(
    'INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)'
);
const touchConversation = db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?');
const setTitle = db.prepare('UPDATE conversations SET title = ? WHERE id = ?');
const lastTwoMessages = db.prepare(
    'SELECT id, role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 2'
);
const updateMessage = db.prepare('UPDATE messages SET content = ?, created_at = ? WHERE id = ?');
const renameStmt = db.prepare('UPDATE conversations SET title = ? WHERE id = ? AND user_id = ?');
// Every function takes the owner's id. A conversation of another user looks like it does not exist.

function create(userId, mode = 'normal') {
    const now = new Date().toISOString();
    const id = randomUUID();
    insertConversation.run(id, userId, mode, 'New conversation', now, now);
    return { id, mode, title: 'New conversation', createdAt: now, updatedAt: now, messages: [] };
}

// Only the conversations of one mode: the two modes never mix (context isolation)
function list(userId, mode = 'normal') {
    return selectList.all(userId, mode).map((row) => ({
        id: row.id,
        mode: row.mode,
        title: row.title,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messageCount: Number(row.message_count),
    }));
}

function get(id, userId) {
    const row = selectConversation.get(id, userId);
    if (!row) return null;

    return {
        id: row.id,
        mode: row.mode,
        title: row.title,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messages: selectMessages.all(id).map((m) => ({
            role: m.role,
            content: m.content,
            createdAt: m.created_at,
            attachments: attachments.listForMessage(m.id),
        })),
    };
}

function remove(id, userId) {
    return deleteConversation.run(id, userId).changes > 0;
}

// Saves the user message (with its files) and the assistant reply together (one transaction),
// so history never ends up with a user message that has no answer.
function addExchange(id, userId, userText, assistantText, files = []) {
    if (!selectConversation.get(id, userId)) return null;

    const now = new Date().toISOString();
    // A message with only files is named after the first file
    const title = (userText || files[0]?.name || 'New conversation').slice(0, 40);
    db.exec('BEGIN');
    try {
        if (countMessages.get(id).n === 0) setTitle.run(title, id);
        const { lastInsertRowid } = insertMessage.run(id, 'user', userText, now);
        attachments.link(
            files.map((file) => file.id),
            userId,
            Number(lastInsertRowid)
        );
        insertMessage.run(id, 'assistant', assistantText, now);
        touchConversation.run(now, id);
        db.exec('COMMIT');
    } catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }
    return get(id, userId);
}

function rename(id, userId, title) {
    return renameStmt.run(title, id, userId).changes > 0;
}

// Replaces the last user message and the reply after it (regenerate or edit).
// Returns null when the conversation does not end with a user message and its reply.
function replaceLastExchange(id, userId, userText, assistantText) {
    const conversation = selectConversation.get(id, userId);
    if (!conversation) return null;

    const [assistant, user] = lastTwoMessages.all(id);
    if (assistant?.role !== 'assistant' || user?.role !== 'user') return null;

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
        // The title follows the first message, unless the user renamed the conversation
        const onlyExchange = countMessages.get(id).n === 2;
        if (onlyExchange && conversation.title === user.content.slice(0, 40)) {
            setTitle.run(userText.slice(0, 40), id);
        }
        updateMessage.run(userText, now, user.id);
        updateMessage.run(assistantText, now, assistant.id);
        touchConversation.run(now, id);
        db.exec('COMMIT');
    } catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }
    return get(id, userId);
}

module.exports = { create, list, get, remove, rename, addExchange, replaceLastExchange };

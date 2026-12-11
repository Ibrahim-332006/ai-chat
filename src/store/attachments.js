const { randomUUID } = require('node:crypto');
const db = require('../db');

const STALE_HOURS = 24; // unsent files older than this are removed

const insertAttachment = db.prepare(
    'INSERT INTO attachments (id, user_id, kind, mime, name, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
const selectAttachment = db.prepare(
    'SELECT kind, mime, name, size, data, message_id FROM attachments WHERE id = ? AND user_id = ?'
);
const deleteUnsent = db.prepare(
    'DELETE FROM attachments WHERE id = ? AND user_id = ? AND message_id IS NULL'
);
const deleteStale = db.prepare(
    'DELETE FROM attachments WHERE message_id IS NULL AND created_at <= ?'
);
const selectUnsentFile = db.prepare(
    'SELECT id, kind, mime, name, data FROM attachments WHERE id = ? AND user_id = ? AND message_id IS NULL'
);
const linkToMessage = db.prepare(
    'UPDATE attachments SET message_id = ? WHERE id = ? AND user_id = ? AND message_id IS NULL'
);
const selectForMessage = db.prepare(
    'SELECT id, kind, mime, name, size FROM attachments WHERE message_id = ? ORDER BY rowid'
);
// Every function takes the owner's id. A file of another user looks like it does not exist.

function create(userId, { kind, mime, name, data }) {
    const now = new Date();
    deleteStale.run(new Date(now.getTime() - STALE_HOURS * 60 * 60 * 1000).toISOString());

    const id = randomUUID();
    insertAttachment.run(id, userId, kind, mime, name, data.length, data, now.toISOString());
    return { id, kind, name, mime, size: data.length };
}

function get(id, userId) {
    const row = selectAttachment.get(id, userId);
    if (!row) return null;

    return {
        id,
        kind: row.kind,
        mime: row.mime,
        name: row.name,
        size: row.size,
        sent: row.message_id !== null,
        data: Buffer.from(row.data), // node:sqlite returns a Uint8Array
    };
}

// Only a file that was not sent with a message can be removed
function removeUnsent(id, userId) {
    return deleteUnsent.run(id, userId).changes > 0;
}

// Returns the files (with their data) that can still be sent with a message,
// or null when one is missing, belongs to another user or was already sent
function findUnsent(ids, userId) {
    const rows = ids.map((id) => selectUnsentFile.get(id, userId));
    if (rows.some((row) => !row)) return null;
    return rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        mime: row.mime,
        name: row.name,
        data: Buffer.from(row.data),
    }));
}

// Must run inside the transaction that saves the message
function link(ids, userId, messageId) {
    for (const id of ids) linkToMessage.run(messageId, id, userId);
}

// File details (without data) of one message, in upload order
function listForMessage(messageId) {
    return selectForMessage.all(messageId).map((row) => ({
        id: row.id,
        kind: row.kind,
        mime: row.mime,
        name: row.name,
        size: row.size,
    }));
}

module.exports = { create, get, removeUnsent, findUnsent, link, listForMessage };

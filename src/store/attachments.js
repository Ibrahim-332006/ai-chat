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

module.exports = { create, get, removeUnsent };
const { randomUUID } = require('node:crypto');
const db = require('../db');
const { newToken, hashToken } = require('../auth');

const SESSION_DAYS = 30;

const insertUser = db.prepare(
    'INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)'
);
const selectByEmail = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?');
const selectInstructions = db.prepare('SELECT instructions FROM users WHERE id = ?');
const updateInstructions = db.prepare('UPDATE users SET instructions = ? WHERE id = ?');
const insertSession = db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
);
const selectSession = db.prepare(`
    SELECT u.id, u.email, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
`);
const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');

// Returns { id, email }, or null when the email is already registered
function createUser(email, passwordHash) {
    const id = randomUUID();
    try {
        insertUser.run(id, email, passwordHash, new Date().toISOString());
    } catch (err) {
        if (/UNIQUE/i.test(err.message)) return null;
        throw err;
    }
    return { id, email };
}

function findByEmail(email) {
    return selectByEmail.get(email) ?? null;
}

function getInstructions(userId) {
    return selectInstructions.get(userId)?.instructions ?? '';
}

function setInstructions(userId, instructions) {
    updateInstructions.run(instructions, userId);
}

// Returns the raw token (the database only keeps its hash)
function createSession(userId) {
    const now = new Date();
    const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    deleteExpired.run(now.toISOString());

    const token = newToken();
    insertSession.run(hashToken(token), userId, now.toISOString(), expires.toISOString());
    return token;
}

// Returns { id, email } for a valid token, otherwise null
function findSession(token) {
    const row = selectSession.get(hashToken(token));
    if (!row) return null;
    if (row.expires_at <= new Date().toISOString()) {
        deleteSession.run(hashToken(token));
        return null;
    }
    return { id: row.id, email: row.email };
}

function removeSession(token) {
    deleteSession.run(hashToken(token));
}

module.exports = {
    createUser,
    findByEmail,
    getInstructions,
    setInstructions,
    createSession,
    findSession,
    removeSession,
};

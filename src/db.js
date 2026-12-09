const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

const inMemory = config.db.path === ':memory:';
const file = inMemory ? ':memory:' : path.resolve(config.db.path);

if (!inMemory) fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new DatabaseSync(file);

db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
        id            TEXT PRIMARY KEY,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at    TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
        id         TEXT PRIMARY KEY,
        user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
        title      TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role            TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content         TEXT NOT NULL,
        created_at      TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages (conversation_id, id);
`);

// Databases created before auth have no user_id column: add it.
// Old conversations keep user_id NULL, so no user can see them.
const columns = db.prepare('PRAGMA table_info(conversations)').all();
if (!columns.some((column) => column.name === 'user_id')) {
    db.exec(
        'ALTER TABLE conversations ADD COLUMN user_id TEXT REFERENCES users(id) ON DELETE CASCADE'
    );
}

// Databases created before custom instructions have no such column
const userColumns = db.prepare('PRAGMA table_info(users)').all();
if (!userColumns.some((column) => column.name === 'instructions')) {
    db.exec("ALTER TABLE users ADD COLUMN instructions TEXT NOT NULL DEFAULT ''");
}

db.exec(`
    CREATE INDEX IF NOT EXISTS idx_conversations_user
        ON conversations (user_id, updated_at);
`);

// Files the user uploads. message_id stays NULL until the file is sent with a message.
db.exec(`
    CREATE TABLE IF NOT EXISTS attachments (
        id         TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,
        kind       TEXT NOT NULL CHECK (kind IN ('image', 'pdf', 'text')),
        mime       TEXT NOT NULL,
        name       TEXT NOT NULL,
        size       INTEGER NOT NULL,
        data       BLOB NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_attachments_message
        ON attachments (message_id);
`);

module.exports = db;

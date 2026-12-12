// The schema as it was before migrations existed (same SQL as the old db.js).
// IF NOT EXISTS and the column checks make it safe on a new database,
// on the current one (nothing changes), and on an old one from before auth.
function hasColumn(db, table, column) {
    return db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .some((c) => c.name === column);
}

module.exports = {
    id: 1,
    name: 'baseline',
    up(db) {
        db.exec(`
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
        if (!hasColumn(db, 'conversations', 'user_id')) {
            db.exec(
                'ALTER TABLE conversations ADD COLUMN user_id TEXT REFERENCES users(id) ON DELETE CASCADE'
            );
        }

        // Databases created before custom instructions have no such column
        if (!hasColumn(db, 'users', 'instructions')) {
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
    },
};

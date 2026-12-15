// Each conversation belongs to one mode, and each user has settings per mode (D-002).
// users.instructions is kept as it is (not dropped): the code reads user_mode_settings from now on.
module.exports = {
    id: 2,
    name: 'modes',
    up(db) {
        db.exec(`
            ALTER TABLE conversations
                ADD COLUMN mode TEXT NOT NULL DEFAULT 'normal' CHECK (mode IN ('normal', 'hacking'));

            CREATE INDEX IF NOT EXISTS idx_conversations_user_mode
                ON conversations (user_id, mode, updated_at);

            CREATE TABLE IF NOT EXISTS user_mode_settings (
                user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                mode         TEXT NOT NULL CHECK (mode IN ('normal', 'hacking')),
                instructions TEXT NOT NULL DEFAULT '',
                updated_at   TEXT NOT NULL,
                PRIMARY KEY (user_id, mode)
            );

            -- The instructions users already saved become their normal-mode instructions
            INSERT INTO user_mode_settings (user_id, mode, instructions, updated_at)
                SELECT id, 'normal', instructions, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
                FROM users
                WHERE instructions <> '';
        `);
    },
};

// Runs each migration once, in id order, each one inside its own transaction.
// The PRAGMAs (foreign_keys, journal_mode) stay in db.js: SQLite can't change them inside a transaction.
function migrate(db, migrations) {
    const ids = new Set(migrations.map((m) => m.id));
    if (ids.size !== migrations.length) throw new Error('duplicate migration id');

    db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id         INTEGER PRIMARY KEY,
            name       TEXT NOT NULL,
            applied_at TEXT NOT NULL
        )
    `);

    const applied = new Set(
        db
            .prepare('SELECT id FROM schema_migrations')
            .all()
            .map((row) => row.id)
    );

    // The database has a migration this code does not know: stop before touching anything
    for (const id of applied) {
        if (!ids.has(id)) {
            throw new Error(
                `unknown migration ${id} in the database: the code is older than the database`
            );
        }
    }

    const record = db.prepare(
        'INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)'
    );
    const ran = [];

    for (const m of [...migrations].sort((a, b) => a.id - b.id)) {
        if (applied.has(m.id)) continue;
        db.exec('BEGIN');
        try {
            m.up(db);
            record.run(m.id, m.name, new Date().toISOString());
            db.exec('COMMIT');
        } catch (err) {
            db.exec('ROLLBACK'); // the database goes back to how it was before this migration
            throw new Error(`migration ${m.id} (${m.name}) failed: ${err.message}`, { cause: err });
        }
        ran.push(m.id);
    }

    return ran; // the ids that ran now
}

module.exports = { migrate };

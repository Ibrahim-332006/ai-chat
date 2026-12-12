const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { migrate } = require('../src/migrations/runner');
const migrations = require('../src/migrations');

function freshDb() {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    return db;
}

const tables = (db) =>
    db
        .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
        .all()
        .map((row) => row.name);

const columns = (db, table) =>
    db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((c) => c.name);

const appliedIds = (db) =>
    db
        .prepare('SELECT id FROM schema_migrations ORDER BY id')
        .all()
        .map((row) => row.id);

test('migrate builds the whole schema on an empty database and records it', () => {
    const db = freshDb();

    assert.deepEqual(migrate(db, migrations), [1]);
    assert.deepEqual(tables(db), [
        'attachments',
        'conversations',
        'messages',
        'schema_migrations',
        'sessions',
        'users',
    ]);
    assert.ok(columns(db, 'users').includes('instructions'));
    assert.ok(columns(db, 'conversations').includes('user_id'));
    assert.deepEqual(appliedIds(db), [1]);
});

test('migrate does nothing the second time', () => {
    const db = freshDb();
    migrate(db, migrations);

    assert.deepEqual(migrate(db, migrations), []);
    assert.deepEqual(appliedIds(db), [1]);
});

test('a failing migration is rolled back and not recorded', () => {
    const broken = {
        id: 2,
        name: 'broken',
        up(db) {
            db.exec('CREATE TABLE half_done (x INTEGER)');
            throw new Error('boom');
        },
    };
    const db = freshDb();

    assert.throws(
        () => migrate(db, [...migrations, broken]),
        /migration 2 \(broken\) failed: boom/
    );
    assert.equal(tables(db).includes('half_done'), false);
    assert.deepEqual(appliedIds(db), [1]); // the baseline before it stays committed
});

test('an old database from before auth gets the missing columns and keeps its data', () => {
    const db = freshDb();
    db.exec(`
        CREATE TABLE users (
            id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL, created_at TEXT NOT NULL
        );
        CREATE TABLE conversations (
            id TEXT PRIMARY KEY, title TEXT NOT NULL,
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        );
        INSERT INTO users VALUES ('u1', 'old@example.com', 'not-a-real-hash', '2026-01-01');
        INSERT INTO conversations VALUES ('c1', 'old chat', '2026-01-01', '2026-01-01');
    `);

    migrate(db, migrations);

    assert.ok(columns(db, 'conversations').includes('user_id'));
    assert.ok(columns(db, 'users').includes('instructions'));
    const chat = db.prepare('SELECT title, user_id FROM conversations').get();
    assert.equal(chat.title, 'old chat');
    assert.equal(chat.user_id, null);
    assert.equal(db.prepare('SELECT instructions FROM users').get().instructions, '');
});

test('a database with a migration the code does not know stops right away', () => {
    const db = freshDb();
    migrate(db, migrations);
    db.prepare(
        "INSERT INTO schema_migrations (id, name, applied_at) VALUES (99, 'future', '2026-01-01')"
    ).run();

    assert.throws(() => migrate(db, migrations), /unknown migration 99/);
});

test('two migrations with the same id fail right away', () => {
    assert.throws(
        () => migrate(freshDb(), [migrations[0], { ...migrations[0] }]),
        /duplicate migration id/
    );
});

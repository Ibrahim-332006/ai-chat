const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');
const { migrate } = require('./migrations/runner');
const migrations = require('./migrations');

const inMemory = config.db.path === ':memory:';
const file = inMemory ? ':memory:' : path.resolve(config.db.path);

if (!inMemory) fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new DatabaseSync(file);

// PRAGMAs stay outside the migrations: SQLite can't change them inside a transaction
db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
`);

// The schema lives in src/migrations/ now; each migration runs once
migrate(db, migrations);

module.exports = db;

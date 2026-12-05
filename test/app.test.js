const { test, describe, before } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

// Must be set before the app is loaded
process.env.DB_PATH = ':memory:';
process.env.ANTHROPIC_API_KEY = '';
process.env.LOG_LEVEL = 'error';
process.env.RATE_LIMIT_PER_MIN = '1000';
process.env.AUTH_RATE_LIMIT_PER_MIN = '1000';
const app = require('../src/app');
const { registerUser, bearer } = require('./helpers');

let auth;
before(async () => {
    auth = bearer((await registerUser(app)).token);
});

describe('GET /api/health', () => {
    test('returns 200 with ok status', async () => {
        const res = await request(app).get('/api/health');
        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(res.body, { status: 'ok' });
    });
});

describe('POST /api/chat', () => {
    test('returns 400 when message is missing', async () => {
        const res = await request(app).post('/api/chat').set(auth).send({});
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /message is required/);
    });

    test('returns 400 when message is too long', async () => {
        const res = await request(app)
            .post('/api/chat')
            .set(auth)
            .send({ message: 'a'.repeat(2001) });
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /too long/);
    });

    test('returns mock reply when no API key is set', async () => {
        const res = await request(app).post('/api/chat').set(auth).send({ message: 'hello' });
        assert.strictEqual(res.status, 200);
        assert.match(res.body.reply, /You said: "hello"/);
    });
});

describe('Unknown route', () => {
    test('returns 404', async () => {
        const res = await request(app).get('/api/nope');
        assert.strictEqual(res.status, 404);
    });
});

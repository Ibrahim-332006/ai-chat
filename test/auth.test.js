const { test, describe } = require('node:test');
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

describe('POST /api/auth/register', () => {
    test('creates a user and returns a token', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ email: 'New@Example.com', password: 'password123' });
        assert.strictEqual(res.status, 201);
        assert.ok(res.body.token);
        assert.strictEqual(res.body.user.email, 'new@example.com');
        assert.strictEqual(res.body.user.password_hash, undefined);
    });

    test('returns 409 for a duplicate email', async () => {
        const body = { email: 'dup@example.com', password: 'password123' };
        await request(app).post('/api/auth/register').send(body);
        const res = await request(app).post('/api/auth/register').send(body);
        assert.strictEqual(res.status, 409);
    });

    test('returns 400 for an invalid email', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ email: 'not-an-email', password: 'password123' });
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /email is invalid/);
    });

    test('returns 400 for a short password', async () => {
        const res = await request(app)
            .post('/api/auth/register')
            .send({ email: 'short@example.com', password: '123' });
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /at least 8/);
    });

    test('returns 400 when fields are missing', async () => {
        const res = await request(app).post('/api/auth/register').send({});
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /email is required/);
    });
});

describe('POST /api/auth/login', () => {
    test('logs in with the right password', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({ email: 'login@example.com', password: 'password123' });
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'LOGIN@example.com', password: 'password123' });
        assert.strictEqual(res.status, 200);
        assert.ok(res.body.token);
    });

    test('returns 401 for a wrong password', async () => {
        await request(app)
            .post('/api/auth/register')
            .send({ email: 'wrong@example.com', password: 'password123' });
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'wrong@example.com', password: 'badpassword' });
        assert.strictEqual(res.status, 401);
        assert.match(res.body.error, /invalid email or password/);
    });

    test('returns 401 for an unknown email (same message)', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'nobody@example.com', password: 'password123' });
        assert.strictEqual(res.status, 401);
        assert.match(res.body.error, /invalid email or password/);
    });
});

describe('session', () => {
    test('GET /api/auth/me returns the user for a valid token', async () => {
        const { token, email } = await registerUser(app);
        const res = await request(app).get('/api/auth/me').set(bearer(token));
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.user.email, email);
    });

    test('GET /api/auth/me returns 401 without a token', async () => {
        const res = await request(app).get('/api/auth/me');
        assert.strictEqual(res.status, 401);
    });

    test('GET /api/auth/me returns 401 for a bad token', async () => {
        const res = await request(app).get('/api/auth/me').set(bearer('not-a-real-token'));
        assert.strictEqual(res.status, 401);
    });

    test('logout invalidates the token', async () => {
        const { token } = await registerUser(app);
        const out = await request(app).post('/api/auth/logout').set(bearer(token));
        assert.strictEqual(out.status, 204);
        const res = await request(app).get('/api/auth/me').set(bearer(token));
        assert.strictEqual(res.status, 401);
    });
});

describe('protected routes', () => {
    test('conversations and chat require a token', async () => {
        assert.strictEqual((await request(app).get('/api/conversations')).status, 401);
        assert.strictEqual((await request(app).post('/api/conversations')).status, 401);
        const chat = await request(app).post('/api/chat').send({ message: 'hi' });
        assert.strictEqual(chat.status, 401);
    });

    test('health stays public', async () => {
        const res = await request(app).get('/api/health');
        assert.strictEqual(res.status, 200);
    });
});

describe('custom instructions', () => {
    test('start empty, can be saved and are returned by /me', async () => {
        const { token } = await registerUser(app);
        const first = await request(app).get('/api/auth/me').set(bearer(token));
        assert.strictEqual(first.body.user.instructions, '');

        const saved = await request(app)
            .patch('/api/auth/me')
            .set(bearer(token))
            .send({ instructions: '  Be brief.  ' });
        assert.strictEqual(saved.status, 200);
        assert.strictEqual(saved.body.user.instructions, 'Be brief.');

        const again = await request(app).get('/api/auth/me').set(bearer(token));
        assert.strictEqual(again.body.user.instructions, 'Be brief.');
    });

    test('rejects a missing, non-string or too long value', async () => {
        const { token } = await registerUser(app);
        const url = '/api/auth/me';
        const none = await request(app).patch(url).set(bearer(token)).send({});
        assert.strictEqual(none.status, 400);
        const long = await request(app)
            .patch(url)
            .set(bearer(token))
            .send({ instructions: 'a'.repeat(1001) });
        assert.strictEqual(long.status, 400);
        assert.match(long.body.error, /too long/);
    });

    test('are private to each user', async () => {
        const a = await registerUser(app);
        const b = await registerUser(app);
        await request(app)
            .patch('/api/auth/me')
            .set(bearer(a.token))
            .send({ instructions: 'secret' });
        const res = await request(app).get('/api/auth/me').set(bearer(b.token));
        assert.strictEqual(res.body.user.instructions, '');
    });

    test('need a token', async () => {
        const res = await request(app).patch('/api/auth/me').send({ instructions: 'x' });
        assert.strictEqual(res.status, 401);
    });
});

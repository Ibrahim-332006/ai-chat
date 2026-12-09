const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { once } = require('node:events');
const request = require('supertest');

let fake;
let behavior = 'ok';
let lastBody = null;
let app;
let auth;

before(async () => {
    // A fake model server
    fake = http.createServer((req, res) => {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
            lastBody = JSON.parse(body);
            if (behavior === 'fail') {
                res.statusCode = 500;
                res.end('boom');
                return;
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ reply: 'custom model says hi' }));
        });
    });
    fake.listen(0, '127.0.0.1');
    await once(fake, 'listening');

    // Must be set before the app is loaded
    process.env.DB_PATH = ':memory:';
    process.env.LOG_LEVEL = 'error';
    process.env.RATE_LIMIT_PER_MIN = '1000';
    process.env.AUTH_RATE_LIMIT_PER_MIN = '1000';
    process.env.AI_PROVIDER = 'custom';
    process.env.CUSTOM_AI_URL = `http://127.0.0.1:${fake.address().port}/chat`;
    app = require('../src/app');

    const { registerUser, bearer } = require('./helpers');
    auth = bearer((await registerUser(app)).token);
});

after(() => {
    fake.closeAllConnections();
    fake.close();
});

async function newConversation() {
    const res = await request(app).post('/api/conversations').set(auth);
    return res.body.id;
}

describe('custom AI provider', () => {
    test('sends the history to the model and saves its reply', async () => {
        behavior = 'ok';
        const id = await newConversation();
        const res = await request(app)
            .post(`/api/conversations/${id}/messages`)
            .set(auth)
            .send({ message: 'hello' });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.reply, 'custom model says hi');
        assert.deepStrictEqual(lastBody.messages, [{ role: 'user', content: 'hello' }]);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(saved.body.messages.length, 2);
    });

    test('streams the reply as text events then done', async () => {
        behavior = 'ok';
        const id = await newConversation();
        const res = await request(app)
            .post(`/api/conversations/${id}/messages/stream`)
            .set(auth)
            .send({ message: 'hi' })
            .buffer(true)
            .parse((response, callback) => {
                let data = '';
                response.setEncoding('utf8');
                response.on('data', (chunk) => (data += chunk));
                response.on('end', () => callback(null, data));
            });

        assert.strictEqual(res.status, 200);
        const texts = [...res.body.matchAll(/event: text\ndata: (.+)\n/g)].map(
            (m) => JSON.parse(m[1]).text
        );
        assert.strictEqual(texts.join(''), 'custom model says hi');
        assert.match(res.body, /event: done/);
    });

    test('returns 502 and saves nothing when the model fails', async () => {
        behavior = 'fail';
        const id = await newConversation();
        const res = await request(app)
            .post(`/api/conversations/${id}/messages`)
            .set(auth)
            .send({ message: 'hello' });

        assert.strictEqual(res.status, 502);
        assert.strictEqual(res.body.error, 'AI service error');

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.deepStrictEqual(saved.body.messages, []);
    });
});

describe('user instructions', () => {
    test('are sent to the model as `system`', async () => {
        behavior = 'ok';
        await request(app)
            .patch('/api/auth/me')
            .set(auth)
            .send({ instructions: 'Answer like a pirate' });
        const id = await newConversation();
        await request(app)
            .post(`/api/conversations/${id}/messages`)
            .set(auth)
            .send({ message: 'hello' });

        // The base prompt comes first, then the user's own instructions
        assert.match(lastBody.system, /^You are a helpful/);
        assert.match(lastBody.system, /Answer like a pirate$/);
    });
});

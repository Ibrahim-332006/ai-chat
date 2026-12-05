const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { once } = require('node:events');
const request = require('supertest');

// Must be set before the app is loaded
process.env.DB_PATH = ':memory:';
process.env.ANTHROPIC_API_KEY = '';
process.env.LOG_LEVEL = 'error';
process.env.RATE_LIMIT_PER_MIN = '1000';
process.env.AUTH_RATE_LIMIT_PER_MIN = '1000';
const app = require('../src/app');
const { registerUser, bearer } = require('./helpers');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let server;
let auth;

before(async () => {
    server = app.listen(0);
    await once(server, 'listening');
    auth = bearer((await registerUser(app)).token);
});

after(() => {
    server.close();
});

// Starts a stream, waits for the first piece of the reply, then closes the connection
function startAndAbort(conversationId, message) {
    return new Promise((resolve, reject) => {
        const req = http.request(
            {
                port: server.address().port,
                path: `/api/conversations/${conversationId}/messages/stream`,
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...auth },
            },
            (res) => {
                res.once('data', () => {
                    req.destroy();
                    resolve();
                });
            }
        );
        req.on('error', () => {}); // destroying the request raises ECONNRESET
        req.setTimeout(5000, () => reject(new Error('no data received')));
        req.write(JSON.stringify({ message }));
        req.end();
    });
}

describe('stopping a streamed reply', () => {
    test('saves nothing when the client aborts mid-reply', async () => {
        const created = await request(app).post('/api/conversations').set(auth);
        const id = created.body.id;

        // A long message gives a long mock reply (one word every 100 ms)
        await startAndAbort(id, 'word '.repeat(40));
        await sleep(800); // let the server notice the closed connection

        const res = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(res.status, 200);
        assert.deepStrictEqual(res.body.messages, []);
        assert.strictEqual(res.body.title, 'New conversation');
    });
});

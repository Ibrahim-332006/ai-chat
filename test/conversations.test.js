const { test, describe } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

// Must be set before the app is loaded: in-memory DB, mock AI, quiet logs
process.env.DB_PATH = ':memory:';
process.env.ANTHROPIC_API_KEY = '';
process.env.LOG_LEVEL = 'error';
const app = require('../src/app');

async function createConversation() {
    const res = await request(app).post('/api/conversations');
    assert.strictEqual(res.status, 201);
    return res.body;
}

// Reads an SSE body into a list of { event, data }
function parseSse(text) {
    return text
        .split('\n\n')
        .filter((block) => block.startsWith('event:'))
        .map((block) => {
            const [eventLine, dataLine] = block.split('\n');
            return {
                event: eventLine.slice('event: '.length),
                data: JSON.parse(dataLine.slice('data: '.length)),
            };
        });
}

describe('conversations CRUD', () => {
    test('creates a conversation with an id and no messages', async () => {
        const conv = await createConversation();
        assert.ok(conv.id);
        assert.strictEqual(conv.title, 'New conversation');
        assert.deepStrictEqual(conv.messages, []);
    });

    test('lists conversations with messageCount', async () => {
        const conv = await createConversation();
        const res = await request(app).get('/api/conversations');
        assert.strictEqual(res.status, 200);
        const found = res.body.conversations.find((c) => c.id === conv.id);
        assert.ok(found);
        assert.strictEqual(found.messageCount, 0);
    });

    test('gets a conversation by id', async () => {
        const conv = await createConversation();
        const res = await request(app).get(`/api/conversations/${conv.id}`);
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.id, conv.id);
    });

    test('returns 404 for an unknown conversation', async () => {
        const res = await request(app).get('/api/conversations/not-a-real-id');
        assert.strictEqual(res.status, 404);
        assert.match(res.body.error, /conversation not found/);
    });

    test('deletes a conversation, then returns 404', async () => {
        const conv = await createConversation();
        const del = await request(app).delete(`/api/conversations/${conv.id}`);
        assert.strictEqual(del.status, 204);
        const after = await request(app).get(`/api/conversations/${conv.id}`);
        assert.strictEqual(after.status, 404);
    });
});

describe('POST /api/conversations/:id/messages', () => {
    test('returns a reply and saves both messages', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages`)
            .send({ message: 'hello' });
        assert.strictEqual(res.status, 200);
        assert.match(res.body.reply, /You said: "hello"/);

        const saved = await request(app).get(`/api/conversations/${conv.id}`);
        assert.strictEqual(saved.body.title, 'hello');
        assert.deepStrictEqual(
            saved.body.messages.map((m) => m.role),
            ['user', 'assistant']
        );
    });

    test('keeps history between messages', async () => {
        const conv = await createConversation();
        const url = `/api/conversations/${conv.id}/messages`;
        await request(app).post(url).send({ message: 'one' });
        const res = await request(app).post(url).send({ message: 'two' });
        assert.match(res.body.reply, /Context: 3 message\(s\)/);
    });

    test('returns 400 for an empty message', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages`)
            .send({ message: '' });
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /message is required/);
    });

    test('returns 404 for an unknown conversation', async () => {
        const res = await request(app)
            .post('/api/conversations/not-a-real-id/messages')
            .send({ message: 'hello' });
        assert.strictEqual(res.status, 404);
    });
});

describe('POST /api/conversations/:id/messages/stream', () => {
    test('streams text events then done, and saves the exchange', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages/stream`)
            .send({ message: 'hi' })
            .buffer(true)
            .parse((response, callback) => {
                let data = '';
                response.setEncoding('utf8');
                response.on('data', (chunk) => (data += chunk));
                response.on('end', () => callback(null, data));
            });

        assert.strictEqual(res.status, 200);
        assert.match(res.headers['content-type'], /text\/event-stream/);

        const events = parseSse(res.body);
        assert.ok(events.length > 2);
        assert.strictEqual(events.at(-1).event, 'done');
        assert.ok(events.slice(0, -1).every((e) => e.event === 'text'));

        const full = events
            .filter((e) => e.event === 'text')
            .map((e) => e.data.text)
            .join('');
        assert.match(full, /You said: "hi"/);

        const saved = await request(app).get(`/api/conversations/${conv.id}`);
        assert.strictEqual(saved.body.messages.length, 2);
        assert.strictEqual(saved.body.messages[1].content, full);
    });

    test('returns 400 (not a stream) for an invalid message', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages/stream`)
            .send({});
        assert.strictEqual(res.status, 400);
    });
});

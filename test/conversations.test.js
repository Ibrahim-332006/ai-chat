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
const store = require('../src/store/conversations');
const { registerUser, bearer } = require('./helpers');

let auth;
before(async () => {
    auth = bearer((await registerUser(app)).token);
});

async function createConversation(headers = auth) {
    const res = await request(app).post('/api/conversations').set(headers);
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
        const res = await request(app).get('/api/conversations').set(auth);
        assert.strictEqual(res.status, 200);
        const found = res.body.conversations.find((c) => c.id === conv.id);
        assert.ok(found);
        assert.strictEqual(found.messageCount, 0);
    });

    test('gets a conversation by id', async () => {
        const conv = await createConversation();
        const res = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.id, conv.id);
    });

    test('returns 404 for an unknown conversation', async () => {
        const res = await request(app).get('/api/conversations/not-a-real-id').set(auth);
        assert.strictEqual(res.status, 404);
        assert.match(res.body.error, /conversation not found/);
    });

    test('deletes a conversation, then returns 404', async () => {
        const conv = await createConversation();
        const del = await request(app).delete(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(del.status, 204);
        const after = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(after.status, 404);
    });
});

describe('ownership', () => {
    test('another user cannot read, list, write to or delete my conversation', async () => {
        const other = bearer((await registerUser(app)).token);
        const conv = await createConversation();
        const url = `/api/conversations/${conv.id}`;

        assert.strictEqual((await request(app).get(url).set(other)).status, 404);
        assert.strictEqual((await request(app).delete(url).set(other)).status, 404);
        const post = await request(app)
            .post(`${url}/messages`)
            .set(other)
            .send({ message: 'hello' });
        assert.strictEqual(post.status, 404);

        const list = await request(app).get('/api/conversations').set(other);
        assert.ok(!list.body.conversations.some((c) => c.id === conv.id));

        // The owner still has it
        assert.strictEqual((await request(app).get(url).set(auth)).status, 200);
    });
});

describe('POST /api/conversations/:id/messages', () => {
    test('returns a reply and saves both messages', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages`)
            .set(auth)
            .send({ message: 'hello' });
        assert.strictEqual(res.status, 200);
        assert.match(res.body.reply, /You said: "hello"/);

        const saved = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(saved.body.title, 'hello');
        assert.deepStrictEqual(
            saved.body.messages.map((m) => m.role),
            ['user', 'assistant']
        );
    });

    test('keeps history between messages', async () => {
        const conv = await createConversation();
        const url = `/api/conversations/${conv.id}/messages`;
        await request(app).post(url).set(auth).send({ message: 'one' });
        const res = await request(app).post(url).set(auth).send({ message: 'two' });
        assert.match(res.body.reply, /Context: 3 message\(s\)/);
    });

    test('returns 400 for an empty message', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages`)
            .set(auth)
            .send({ message: '' });
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /message is required/);
    });

    test('returns 404 for an unknown conversation', async () => {
        const res = await request(app)
            .post('/api/conversations/not-a-real-id/messages')
            .set(auth)
            .send({ message: 'hello' });
        assert.strictEqual(res.status, 404);
    });
});

describe('POST /api/conversations/:id/messages/stream', () => {
    test('streams text events then done, and saves the exchange', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages/stream`)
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

        const saved = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(saved.body.messages.length, 2);
        assert.strictEqual(saved.body.messages[1].content, full);
    });

    test('returns 400 (not a stream) for an invalid message', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .post(`/api/conversations/${conv.id}/messages/stream`)
            .set(auth)
            .send({});
        assert.strictEqual(res.status, 400);
    });
});

describe('PATCH /api/conversations/:id', () => {
    test('renames a conversation', async () => {
        const conv = await createConversation();
        const res = await request(app)
            .patch(`/api/conversations/${conv.id}`)
            .set(auth)
            .send({ title: '  My chat  ' });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.title, 'My chat');

        const saved = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(saved.body.title, 'My chat');
    });

    test('returns 400 for an empty or too long title', async () => {
        const conv = await createConversation();
        const url = `/api/conversations/${conv.id}`;
        const empty = await request(app).patch(url).set(auth).send({ title: '   ' });
        assert.strictEqual(empty.status, 400);
        const long = await request(app)
            .patch(url)
            .set(auth)
            .send({ title: 'a'.repeat(101) });
        assert.strictEqual(long.status, 400);
    });

    test('another user cannot rename it', async () => {
        const other = bearer((await registerUser(app)).token);
        const conv = await createConversation();
        const res = await request(app)
            .patch(`/api/conversations/${conv.id}`)
            .set(other)
            .send({ title: 'hacked' });
        assert.strictEqual(res.status, 404);
    });
});

describe('POST /api/conversations/:id/regenerate/stream', () => {
    function regenerate(id, body, headers = auth) {
        return request(app)
            .post(`/api/conversations/${id}/regenerate/stream`)
            .set(headers)
            .send(body)
            .buffer(true)
            .parse((response, callback) => {
                let data = '';
                response.setEncoding('utf8');
                response.on('data', (chunk) => (data += chunk));
                response.on('end', () => callback(null, data));
            });
    }

    async function conversationWith(message) {
        const conv = await createConversation();
        await request(app)
            .post(`/api/conversations/${conv.id}/messages`)
            .set(auth)
            .send({ message });
        return conv.id;
    }

    test('answers the last message again and keeps two messages', async () => {
        const id = await conversationWith('hello');
        const res = await regenerate(id, {});
        assert.strictEqual(res.status, 200);
        assert.match(res.body, /event: done/);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(saved.body.messages.length, 2);
        assert.strictEqual(saved.body.messages[0].content, 'hello');
        assert.match(saved.body.messages[1].content, /You said: "hello"/);
    });

    test('edits the last user message and replaces the reply', async () => {
        const id = await conversationWith('first');
        const res = await regenerate(id, { message: 'edited' });
        assert.match(res.body, /event: done/);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(saved.body.messages.length, 2);
        assert.strictEqual(saved.body.messages[0].content, 'edited');
        assert.match(saved.body.messages[1].content, /You said: "edited"/);
        assert.strictEqual(saved.body.title, 'edited');
    });

    test('returns 409 when there is nothing to regenerate', async () => {
        const conv = await createConversation();
        const res = await regenerate(conv.id, {});
        assert.strictEqual(res.status, 409);
    });

    test('returns 400 for an empty edited message', async () => {
        const id = await conversationWith('hello');
        const res = await regenerate(id, { message: '' });
        assert.strictEqual(res.status, 400);
    });

    test('another user gets 404', async () => {
        const other = bearer((await registerUser(app)).token);
        const id = await conversationWith('hello');
        const res = await regenerate(id, {}, other);
        assert.strictEqual(res.status, 404);
    });
});

describe('conversation mode', () => {
    test('a new conversation is in normal mode', async () => {
        const conv = await createConversation();
        assert.strictEqual(conv.mode, 'normal');

        const res = await request(app).get(`/api/conversations/${conv.id}`).set(auth);
        assert.strictEqual(res.body.mode, 'normal');
    });

    test('hacking mode stays closed for now', async () => {
        const created = await request(app)
            .post('/api/conversations')
            .set(auth)
            .send({ mode: 'hacking' });
        assert.strictEqual(created.status, 403);

        const listed = await request(app).get('/api/conversations?mode=hacking').set(auth);
        assert.strictEqual(listed.status, 403);
    });

    test('an unknown mode is refused', async () => {
        const res = await request(app).post('/api/conversations').set(auth).send({ mode: 'admin' });
        assert.strictEqual(res.status, 400);
    });

    test('the list only shows conversations of the asked mode', async () => {
        const { token, user } = await registerUser(app);
        const headers = bearer(token);
        const normal = await createConversation(headers);
        // Hacking conversations can't be made through the API yet, so the store makes one
        const hidden = store.create(user.id, 'hacking');

        const res = await request(app).get('/api/conversations').set(headers);
        const ids = res.body.conversations.map((c) => c.id);
        assert.deepStrictEqual(ids, [normal.id]);
        assert.ok(!ids.includes(hidden.id));
    });
});

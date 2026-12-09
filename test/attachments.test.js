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
const db = require('../src/db');
const { registerUser, bearer } = require('./helpers');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

let auth;
before(async () => {
    auth = bearer((await registerUser(app)).token);
});

function upload(data, type, name = 'file', headers = auth) {
    return request(app)
        .post('/api/attachments')
        .set(headers)
        .set('Content-Type', 'application/octet-stream')
        .set('X-File-Type', type)
        .set('X-File-Name', encodeURIComponent(name))
        .send(data);
}

// Reads the body as raw bytes, whatever the content type
function download(id, headers = auth) {
    return request(app)
        .get(`/api/attachments/${id}`)
        .set(headers)
        .buffer(true)
        .parse((response, callback) => {
            const chunks = [];
            response.on('data', (chunk) => chunks.push(chunk));
            response.on('end', () => callback(null, Buffer.concat(chunks)));
        });
}

describe('POST /api/attachments', () => {
    test('stores an image and returns its details', async () => {
        const res = await upload(PNG, 'image/png', 'photo.png');
        assert.strictEqual(res.status, 201);
        assert.ok(res.body.id);
        assert.deepStrictEqual(
            { kind: res.body.kind, mime: res.body.mime, name: res.body.name, size: res.body.size },
            { kind: 'image', mime: 'image/png', name: 'photo.png', size: PNG.length }
        );

        const file = await download(res.body.id);
        assert.strictEqual(file.status, 200);
        assert.match(file.headers['content-type'], /^image\/png/);
        assert.ok(file.body.equals(PNG));
    });

    test('stores a text file and keeps a non-English name', async () => {
        const res = await upload(Buffer.from('hello\nابحرم'), 'text/plain', 'تاظحالم.txt');
        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.body.kind, 'text');
        assert.strictEqual(res.body.name, 'تاظحالم.txt');
    });

    test('returns 415 when the content does not match the type', async () => {
        const res = await upload(Buffer.from('not really a png'), 'image/png');
        assert.strictEqual(res.status, 415);
    });

    test('returns 415 for SVG', async () => {
        const svg = Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        );
        const res = await upload(svg, 'image/svg+xml', 'x.svg');
        assert.strictEqual(res.status, 415);
    });

    test('returns 400 when no file is sent', async () => {
        const res = await request(app).post('/api/attachments').set(auth).send({});
        assert.strictEqual(res.status, 400);
        assert.match(res.body.error, /file is required/);
    });

    test('returns 413 for a text file over 100 KB', async () => {
        const res = await upload(Buffer.alloc(100 * 1024 + 1, 'a'), 'text/plain');
        assert.strictEqual(res.status, 413);
        assert.match(res.body.error, /too large/);
    });

    test('returns 413 for a file over 5 MB', async () => {
        const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
        const res = await upload(big, 'image/png');
        assert.strictEqual(res.status, 413);
    });

    test('returns 401 without a token', async () => {
        const res = await upload(PNG, 'image/png', 'photo.png', {});
        assert.strictEqual(res.status, 401);
    });
});

describe('GET and DELETE /api/attachments/:id', () => {
    test('another user cannot read or delete my file', async () => {
        const other = bearer((await registerUser(app)).token);
        const { body } = await upload(PNG, 'image/png');

        assert.strictEqual((await download(body.id, other)).status, 404);
        const del = await request(app).delete(`/api/attachments/${body.id}`).set(other);
        assert.strictEqual(del.status, 404);

        // The owner still has it
        assert.strictEqual((await download(body.id)).status, 200);
    });

    test('deletes a file that was not sent yet', async () => {
        const { body } = await upload(PNG, 'image/png');
        const del = await request(app).delete(`/api/attachments/${body.id}`).set(auth);
        assert.strictEqual(del.status, 204);
        assert.strictEqual((await download(body.id)).status, 404);
    });

    test('removes unsent files older than 24 hours on the next upload', async () => {
        const old = await upload(Buffer.from('old'), 'text/plain');
        db.prepare('UPDATE attachments SET created_at = ? WHERE id = ?').run(
            '2000-01-01T00:00:00.000Z',
            old.body.id
        );

        await upload(Buffer.from('new'), 'text/plain');
        assert.strictEqual((await download(old.body.id)).status, 404);
    });
});

describe('sending files with a message', () => {
    async function newConversation() {
        const res = await request(app).post('/api/conversations').set(auth);
        return res.body.id;
    }

    function send(id, body) {
        return request(app).post(`/api/conversations/${id}/messages`).set(auth).send(body);
    }

    test('links the files to the user message and gives them to the model', async () => {
        const image = (await upload(PNG, 'image/png', 'photo.png')).body;
        const note = (await upload(Buffer.from('buy milk'), 'text/plain', 'note.txt')).body;
        const id = await newConversation();

        const res = await send(id, {
            message: 'what is this?',
            attachmentIds: [image.id, note.id],
        });
        assert.strictEqual(res.status, 200);
        // The mock repeats what it received: the image is named, the text file is pasted in
        assert.match(res.body.reply, /\[attached image: photo\.png\]/);
        assert.match(res.body.reply, /buy milk/);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        const [user, assistant] = saved.body.messages;
        assert.deepStrictEqual(
            user.attachments.map((a) => a.name),
            ['photo.png', 'note.txt']
        );
        assert.deepStrictEqual(assistant.attachments, []);
    });

    test('accepts a message with only a file and names the conversation after it', async () => {
        const file = (await upload(PNG, 'image/png', 'cat.png')).body;
        const id = await newConversation();

        const res = await send(id, { attachmentIds: [file.id] });
        assert.strictEqual(res.status, 200);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(saved.body.title, 'cat.png');
        assert.strictEqual(saved.body.messages[0].content, '');
    });

    test('a sent file cannot be deleted or sent again, but can still be read', async () => {
        const file = (await upload(PNG, 'image/png')).body;
        await send(await newConversation(), { message: 'one', attachmentIds: [file.id] });

        const del = await request(app).delete(`/api/attachments/${file.id}`).set(auth);
        assert.strictEqual(del.status, 409);
        const again = await send(await newConversation(), {
            message: 'two',
            attachmentIds: [file.id],
        });
        assert.strictEqual(again.status, 400);
        assert.strictEqual((await download(file.id)).status, 200);
    });

    test('rejects a file of another user and more than 4 files', async () => {
        const other = bearer((await registerUser(app)).token);
        const theirs = (await upload(PNG, 'image/png', 'x.png', other)).body;
        const id = await newConversation();
        const res = await send(id, { message: 'hi', attachmentIds: [theirs.id] });
        assert.strictEqual(res.status, 400);

        const five = [];
        for (let i = 0; i < 5; i++) five.push((await upload(PNG, 'image/png')).body.id);
        const tooMany = await send(id, { message: 'hi', attachmentIds: five });
        assert.strictEqual(tooMany.status, 400);
        assert.match(tooMany.body.error, /too many attachments/);
    });

    test('regenerate gives the files of the last message to the model again', async () => {
        const note = (await upload(Buffer.from('secret plan'), 'text/plain', 'plan.txt')).body;
        const id = await newConversation();
        await send(id, { message: 'read it', attachmentIds: [note.id] });

        const res = await request(app)
            .post(`/api/conversations/${id}/regenerate/stream`)
            .set(auth)
            .send({})
            .buffer(true)
            .parse((response, callback) => {
                let data = '';
                response.setEncoding('utf8');
                response.on('data', (chunk) => (data += chunk));
                response.on('end', () => callback(null, data));
            });
        const text = [...res.body.matchAll(/event: text\ndata: (.+)\n/g)]
            .map((m) => JSON.parse(m[1]).text)
            .join('');
        assert.match(text, /secret plan/);
        assert.match(res.body, /event: done/);

        const saved = await request(app).get(`/api/conversations/${id}`).set(auth);
        assert.strictEqual(saved.body.messages[0].attachments.length, 1);
    });

    test('deleting the conversation deletes its files', async () => {
        const file = (await upload(PNG, 'image/png')).body;
        const id = await newConversation();
        await send(id, { message: 'hi', attachmentIds: [file.id] });

        await request(app).delete(`/api/conversations/${id}`).set(auth);
        assert.strictEqual((await download(file.id)).status, 404);
    });
});

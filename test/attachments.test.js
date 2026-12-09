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
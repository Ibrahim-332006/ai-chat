const { TextDecoder } = require('node:util');
const { HttpError } = require('../middleware/errors');
const store = require('../store/attachments');

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // images and PDF
const MAX_TEXT_BYTES = 100 * 1024;
const TEXT_TYPES = ['text/plain', 'text/markdown', 'text/csv', 'application/json'];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ascii = (buffer, start, end) => buffer.toString('latin1', start, end);

// Binary types are recognised from their first bytes, not from what the client says
const SIGNATURES = [
    { kind: 'image', mime: 'image/png', test: (b) => b.subarray(0, 8).equals(PNG) },
    {
        kind: 'image',
        mime: 'image/jpeg',
        test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    },
    {
        kind: 'image',
        mime: 'image/gif',
        test: (b) => ['GIF87a', 'GIF89a'].includes(ascii(b, 0, 6)),
    },
    {
        kind: 'image',
        mime: 'image/webp',
        test: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP',
    },
    { kind: 'pdf', mime: 'application/pdf', test: (b) => ascii(b, 0, 5) === '%PDF-' },
];

const utf8 = new TextDecoder('utf-8', { fatal: true });

function isText(buffer) {
    if (buffer.includes(0)) return false;
    try {
        utf8.decode(buffer);
        return true;
    } catch {
        return false;
    }
}

// Returns { kind, mime } when the content matches the declared type, otherwise null
function detect(buffer, declared) {
    const signature = SIGNATURES.find((s) => s.test(buffer));
    if (signature) return signature.mime === declared ? signature : null;
    if (TEXT_TYPES.includes(declared) && isText(buffer)) return { kind: 'text', mime: declared };
    return null;
}

// Keeps a safe display name: no control characters or path separators, max 200 characters
function parseName(header) {
    let name;
    try {
        name = decodeURIComponent(header || '');
    } catch {
        throw new HttpError(400, 'invalid file name');
    }
    const safe = [...name]
        .filter((ch) => ch >= ' ' && ch !== '\u007f' && ch !== '/' && ch !== '\\')
        .slice(0, 200)
        .join('')
        .trim();
    return safe || 'file';
}

function uploadAttachment(req, res) {
    const data = req.body;
    if (!Buffer.isBuffer(data) || data.length === 0) {
        throw new HttpError(400, 'file is required');
    }

    const declared = (req.get('x-file-type') || '').split(';')[0].trim().toLowerCase();
    const type = detect(data, declared);
    if (!type) throw new HttpError(415, 'unsupported file type');

    const isTextFile = type.kind === 'text';
    if (data.length > (isTextFile ? MAX_TEXT_BYTES : MAX_UPLOAD_BYTES)) {
        throw new HttpError(413, `file is too large (max ${isTextFile ? '100 KB' : '5 MB'})`);
    }

    const attachment = store.create(req.user.id, {
        kind: type.kind,
        mime: type.mime,
        name: parseName(req.get('x-file-name')),
        data,
    });
    res.status(201).json(attachment);
}

function getAttachment(req, res) {
    const file = store.get(req.params.id, req.user.id);
    if (!file) throw new HttpError(404, 'attachment not found');

    res.type(file.mime);
    res.set('Cache-Control', 'private, no-cache');
    res.send(file.data);
}

function deleteAttachment(req, res) {
    const file = store.get(req.params.id, req.user.id);
    if (!file) throw new HttpError(404, 'attachment not found');
    if (file.sent) throw new HttpError(409, 'attachment is already sent');

    store.removeUnsent(req.params.id, req.user.id);
    res.status(204).end();
}

module.exports = { uploadAttachment, getAttachment, deleteAttachment, MAX_UPLOAD_BYTES };

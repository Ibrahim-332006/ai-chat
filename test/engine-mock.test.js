const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMockEngine } = require('../src/engines/mock');
const { toPlainText } = require('../src/engines/plain-text');

async function collect(stream) {
    const events = [];
    for await (const event of stream) events.push(event);
    return events;
}

test('mock engine streams text events then done', async () => {
    const engine = createMockEngine({ delayMs: 0 });
    const events = await collect(engine.stream([{ role: 'user', content: 'hi' }]));

    assert.equal(engine.id, 'mock');
    assert.deepEqual(events.at(-1), { type: 'done' });
    const text = events
        .filter((e) => e.type === 'text')
        .map((e) => e.text)
        .join('');
    assert.match(text, /You said: "hi"/);
    assert.match(text, /Context: 1 message\(s\)/);
});

test('mock engine stops without done when aborted', async () => {
    const controller = new AbortController();
    const engine = createMockEngine({ delayMs: 0 });
    const messages = [{ role: 'user', content: 'hi there' }];
    const events = [];

    for await (const event of engine.stream(messages, { signal: controller.signal })) {
        events.push(event);
        controller.abort(); // stop after the first word
    }

    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'text');
});

test('toPlainText pastes text files and names images and PDF', () => {
    const files = [
        { kind: 'text', name: 'a.txt', data: Buffer.from('hello') },
        { kind: 'image', name: 'b.png', data: Buffer.alloc(0) },
        { kind: 'pdf', name: 'c.pdf', data: Buffer.alloc(0) },
    ];
    const [message] = toPlainText([{ role: 'user', content: 'look', files }]);

    assert.equal(message.role, 'user');
    assert.equal(
        message.content,
        '--- file: a.txt ---\nhello\n--- end of file ---\n\n' +
            '[attached image: b.png]\n\n[attached PDF: c.pdf]\n\nlook'
    );
});

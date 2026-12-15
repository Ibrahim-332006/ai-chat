const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pipeReply } = require('../src/controllers/shared');

// Records what would be sent to the browser
function fakeSse({ aborted = false } = {}) {
    const sent = [];
    return { sent, signal: { aborted }, send: (event, data) => sent.push({ event, data }) };
}

async function* events(...list) {
    for (const event of list) yield event;
}

test('pipeReply sends each text piece and returns the full reply on done', async () => {
    const sse = fakeSse();
    const full = await pipeReply(
        sse,
        events({ type: 'text', text: 'Hel' }, { type: 'text', text: 'lo' }, { type: 'done' })
    );

    assert.equal(full, 'Hello');
    assert.deepEqual(sse.sent, [
        { event: 'text', data: { text: 'Hel' } },
        { event: 'text', data: { text: 'lo' } },
    ]);
});

test('pipeReply returns null when the user stopped the reply', async () => {
    const sse = fakeSse({ aborted: true });
    assert.equal(await pipeReply(sse, events({ type: 'text', text: 'Hel' })), null);
});

test('pipeReply fails when an engine ends without done', async () => {
    await assert.rejects(
        pipeReply(fakeSse(), events({ type: 'text', text: 'x' })),
        (err) => err.code === 'ENGINE_BAD_RESPONSE'
    );
});

test('pipeReply ignores event types it does not know yet', async () => {
    const sse = fakeSse();
    const full = await pipeReply(
        sse,
        events({ type: 'tool_call', name: 'x' }, { type: 'text', text: 'ok' }, { type: 'done' })
    );

    assert.equal(full, 'ok');
    assert.equal(sse.sent.length, 1);
});

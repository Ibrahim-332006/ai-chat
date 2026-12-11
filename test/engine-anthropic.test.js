const { test } = require('node:test');
const assert = require('node:assert/strict');
const Anthropic = require('@anthropic-ai/sdk');
const { createAnthropicEngine } = require('../src/engines/anthropic');

async function collect(stream) {
    const events = [];
    for await (const event of stream) events.push(event);
    return events;
}

const delta = (text) => ({ type: 'content_block_delta', delta: { type: 'text_delta', text } });

// A fake SDK client: records each call, then streams the given events or throws `fail`
function fakeClient(events, { fail } = {}) {
    const calls = [];
    return {
        calls,
        messages: {
            async create(body, options) {
                calls.push({ body, options });
                if (fail) throw fail;
                return (async function* () {
                    for (const event of events) yield event;
                })();
            },
        },
    };
}

const hi = [{ role: 'user', content: 'hi' }];

test('anthropic engine streams text events then done', async () => {
    const client = fakeClient([{ type: 'message_start' }, delta('Hel'), delta('lo')]);
    const engine = createAnthropicEngine({ client, model: 'test-model' });
    const signal = new AbortController().signal;

    const events = await collect(engine.stream(hi, { system: 'be nice', signal }));

    assert.equal(engine.id, 'anthropic');
    assert.deepEqual(events, [
        { type: 'text', text: 'Hel' },
        { type: 'text', text: 'lo' },
        { type: 'done' },
    ]);
    const { body, options } = client.calls[0];
    assert.equal(body.model, 'test-model');
    assert.equal(body.system, 'be nice');
    assert.equal(body.stream, true);
    assert.deepEqual(body.messages, hi);
    assert.equal(options.signal, signal);
});

test('anthropic engine turns files into content blocks', async () => {
    const client = fakeClient([]);
    const engine = createAnthropicEngine({ client, model: 'm' });
    const files = [
        { kind: 'image', mime: 'image/png', name: 'a.png', data: Buffer.from('png') },
        { kind: 'text', name: 'b.txt', data: Buffer.from('hello') },
    ];

    await collect(engine.stream([{ role: 'user', content: 'look', files }]));

    assert.deepEqual(client.calls[0].body.messages[0].content, [
        {
            type: 'image',
            source: { type: 'base64', media_type: 'image/png', data: 'cG5n' },
        },
        { type: 'text', text: '--- file: b.txt ---\nhello\n--- end of file ---' },
        { type: 'text', text: 'look' },
    ]);
});

test('anthropic engine maps SDK errors to EngineError codes', async () => {
    const cases = [
        [new Anthropic.APIConnectionTimeoutError(), 'ENGINE_TIMEOUT'],
        [new Anthropic.APIConnectionError({ message: 'down' }), 'ENGINE_UNAVAILABLE'],
        [Object.assign(new Error('overloaded'), { status: 529 }), 'ENGINE_UNAVAILABLE'],
        [Object.assign(new Error('bad request'), { status: 400 }), 'ENGINE_BAD_RESPONSE'],
    ];

    for (const [fail, code] of cases) {
        const engine = createAnthropicEngine({ client: fakeClient([], { fail }), model: 'm' });
        await assert.rejects(collect(engine.stream(hi)), (err) => {
            assert.equal(err.code, code);
            assert.equal(err.engine, 'anthropic');
            assert.equal(err.cause, fail);
            return true;
        });
    }
});

test('anthropic engine lets the abort error pass when the user stops', async () => {
    const controller = new AbortController();
    controller.abort();
    const abortError = new Error('aborted');
    const engine = createAnthropicEngine({
        client: fakeClient([], { fail: abortError }),
        model: 'm',
    });

    await assert.rejects(
        collect(engine.stream(hi, { signal: controller.signal })),
        (err) => err === abortError
    );
});

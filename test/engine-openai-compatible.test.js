const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ReadableStream } = require('node:stream/web');
const { TextEncoder } = require('node:util');
const { createOpenAiCompatibleEngine } = require('../src/engines/openai-compatible');
const { isEngineError } = require('../src/engines/errors');

const BASE = 'http://127.0.0.1:9/v1';
const hi = [{ role: 'user', content: 'hi' }];

async function collect(stream) {
    const events = [];
    for await (const event of stream) events.push(event);
    return events;
}

// A streamed answer, sent in the given network chunks
function sse(...chunks) {
    const body = new ReadableStream({
        start(controller) {
            for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
            controller.close();
        },
    });
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}
const delta = (text) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
const DONE = 'data: [DONE]\n\n';
const status = (code) => new Response('{}', { status: code });

// A fake fetch: records each call and answers with answer()
function fakeFetch(answer) {
    const calls = [];
    const fn = async (url, options) => {
        calls.push({ url, options, body: JSON.parse(options.body) });
        return answer();
    };
    fn.calls = calls;
    return fn;
}

// Never answers: ends only when its signal aborts.
// The interval keeps Node running, like an open socket would.
const hangingFetch = (url, { signal }) =>
    new Promise((resolve, reject) => {
        if (signal.aborted) return reject(signal.reason);
        const alive = setInterval(() => {}, 1000);
        signal.addEventListener(
            'abort',
            () => {
                clearInterval(alive);
                reject(signal.reason);
            },
            { once: true }
        );
    });

const make = (options) => createOpenAiCompatibleEngine({ baseUrl: BASE, model: 'm', ...options });

test('openai-compatible engine streams each delta as text, then done', async () => {
    const engine = make({ fetchImpl: fakeFetch(() => sse(delta('Hel'), delta('lo'), DONE)) });

    assert.equal(engine.id, 'openai-compatible');
    assert.deepEqual(await collect(engine.stream(hi)), [
        { type: 'text', text: 'Hel' },
        { type: 'text', text: 'lo' },
        { type: 'done' },
    ]);
});

test('openai-compatible engine sends the model, stream, the system first, and the key only when set', async () => {
    const withKey = fakeFetch(() => sse(DONE));
    await collect(
        make({ apiKey: 'test-key', fetchImpl: withKey }).stream(hi, { system: 'be nice' })
    );

    const { url, options, body } = withKey.calls[0];
    assert.equal(String(url), `${BASE}/chat/completions`);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    assert.deepEqual(body, {
        model: 'm',
        stream: true,
        messages: [{ role: 'system', content: 'be nice' }, ...hi],
    });

    const noKey = fakeFetch(() => sse(DONE));
    await collect(make({ fetchImpl: noKey }).stream(hi));
    assert.equal(noKey.calls[0].options.headers.Authorization, undefined);
    assert.deepEqual(noKey.calls[0].body.messages, hi);
});

test('openai-compatible engine joins a line cut between two network chunks', async () => {
    const line = delta('whole');
    const engine = make({
        fetchImpl: fakeFetch(() => sse(line.slice(0, 15), line.slice(15), DONE)),
    });

    assert.deepEqual(await collect(engine.stream(hi)), [
        { type: 'text', text: 'whole' },
        { type: 'done' },
    ]);
});

test('openai-compatible engine maps failures to EngineError codes', async () => {
    const cases = [
        [() => status(500), 'ENGINE_UNAVAILABLE'],
        [() => status(429), 'ENGINE_UNAVAILABLE'],
        [() => status(400), 'ENGINE_BAD_RESPONSE'],
        [() => sse('data: not json\n\n'), 'ENGINE_BAD_RESPONSE'],
        [() => sse(delta('half')), 'ENGINE_BAD_RESPONSE'], // no [DONE]
        [
            () => {
                throw new TypeError('fetch failed');
            },
            'ENGINE_UNAVAILABLE',
        ],
    ];

    for (const [answer, code] of cases) {
        await assert.rejects(collect(make({ fetchImpl: fakeFetch(answer) }).stream(hi)), (err) => {
            assert.ok(isEngineError(err));
            assert.equal(err.code, code);
            assert.equal(err.engine, 'openai-compatible');
            return true;
        });
    }
});

test('openai-compatible engine gives ENGINE_TIMEOUT when the model is too slow', async () => {
    const engine = make({ timeoutMs: 20, fetchImpl: hangingFetch });
    await assert.rejects(collect(engine.stream(hi)), (err) => err.code === 'ENGINE_TIMEOUT');
});

test('openai-compatible engine lets the abort error pass when the user stops', async () => {
    const controller = new AbortController();
    controller.abort();
    const engine = make({ fetchImpl: hangingFetch });

    await assert.rejects(collect(engine.stream(hi, { signal: controller.signal })), (err) => {
        assert.equal(isEngineError(err), false);
        assert.equal(err.name, 'AbortError');
        return true;
    });
});

test('openai-compatible engine needs a valid url and a model', () => {
    assert.throws(() => createOpenAiCompatibleEngine({ baseUrl: 'nope', model: 'm' }), TypeError);
    assert.throws(() => createOpenAiCompatibleEngine({ baseUrl: BASE, model: '' }), TypeError);
});

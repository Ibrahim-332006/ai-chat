const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCustomEngine } = require('../src/engines/custom');
const { isEngineError } = require('../src/engines/errors');

async function collect(stream) {
    const events = [];
    for await (const event of stream) events.push(event);
    return events;
}

const URL_OK = 'http://127.0.0.1:9/chat';
const hi = [{ role: 'user', content: 'hi' }];

const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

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

test('custom engine streams the reply word by word, then done', async () => {
    const fetchImpl = fakeFetch(() => json({ reply: 'hello from custom' }));
    const engine = createCustomEngine({ url: URL_OK, apiKey: 'test-key', fetchImpl });

    const events = await collect(engine.stream(hi, { system: 'be nice' }));

    assert.equal(engine.id, 'custom');
    assert.deepEqual(events, [
        { type: 'text', text: 'hello ' },
        { type: 'text', text: 'from ' },
        { type: 'text', text: 'custom' },
        { type: 'done' },
    ]);
    const { url, options, body } = fetchImpl.calls[0];
    assert.equal(url, URL_OK);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    assert.deepEqual(body, { messages: hi, system: 'be nice' });
});

test('custom engine sends plain text, and no system or key when there are none', async () => {
    const fetchImpl = fakeFetch(() => json({ reply: 'ok' }));
    const engine = createCustomEngine({ url: URL_OK, fetchImpl });
    const files = [{ kind: 'image', name: 'a.png', data: Buffer.alloc(0) }];

    await collect(engine.stream([{ role: 'user', content: 'look', files }]));

    const { options, body } = fetchImpl.calls[0];
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(body, {
        messages: [{ role: 'user', content: '[attached image: a.png]\n\nlook' }],
    });
});

test('custom engine maps failures to EngineError codes', async () => {
    const cases = [
        [() => json({}, 500), 'ENGINE_UNAVAILABLE'],
        [() => json({}, 429), 'ENGINE_UNAVAILABLE'],
        [() => json({}, 400), 'ENGINE_BAD_RESPONSE'],
        [() => new Response('not json', { status: 200 }), 'ENGINE_BAD_RESPONSE'],
        [() => json({ text: 'wrong field' }), 'ENGINE_BAD_RESPONSE'],
        [
            () => {
                throw new TypeError('fetch failed');
            },
            'ENGINE_UNAVAILABLE',
        ],
    ];

    for (const [answer, code] of cases) {
        const engine = createCustomEngine({ url: URL_OK, fetchImpl: fakeFetch(answer) });
        await assert.rejects(collect(engine.stream(hi)), (err) => {
            assert.ok(isEngineError(err));
            assert.equal(err.code, code);
            assert.equal(err.engine, 'custom');
            return true;
        });
    }
});

test('custom engine gives ENGINE_TIMEOUT when the model is too slow', async () => {
    const engine = createCustomEngine({ url: URL_OK, timeoutMs: 20, fetchImpl: hangingFetch });

    await assert.rejects(collect(engine.stream(hi)), (err) => err.code === 'ENGINE_TIMEOUT');
});

test('custom engine lets the abort error pass when the user stops', async () => {
    const controller = new AbortController();
    controller.abort();
    const engine = createCustomEngine({ url: URL_OK, fetchImpl: hangingFetch });

    await assert.rejects(collect(engine.stream(hi, { signal: controller.signal })), (err) => {
        assert.equal(isEngineError(err), false);
        assert.equal(err.name, 'AbortError');
        return true;
    });
});

test('custom engine needs a valid url', () => {
    assert.throws(() => createCustomEngine({ url: 'not a url' }), TypeError);
});

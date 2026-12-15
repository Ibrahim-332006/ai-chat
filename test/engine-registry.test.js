const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createEngineRegistry } = require('../src/engines/registry');
const { createMockEngine } = require('../src/engines/mock');

// The smallest object that follows the engine contract
const fakeEngine = (id) => ({
    id,
    async *stream() {
        yield { type: 'done' };
    },
});

test('registry gets engines by id and lists them in order', () => {
    const registry = createEngineRegistry();
    const mock = createMockEngine({ delayMs: 0 });

    assert.equal(registry.register(mock), mock);
    registry.register(fakeEngine('other'));

    assert.equal(registry.get('mock'), mock);
    assert.equal(registry.has('other'), true);
    assert.equal(registry.has('nope'), false);
    assert.deepEqual(registry.list(), ['mock', 'other']);
});

test('registry throws for an unknown id', () => {
    const registry = createEngineRegistry();
    assert.throws(() => registry.get('missing'), /unknown engine: missing/);
});

test('registry rejects a duplicate id', () => {
    const registry = createEngineRegistry();
    registry.register(fakeEngine('mock'));
    assert.throws(() => registry.register(fakeEngine('mock')), /already registered: mock/);
});

test('registry rejects something that is not an engine', () => {
    const registry = createEngineRegistry();
    assert.throws(() => registry.register(null), TypeError);
    assert.throws(() => registry.register({ id: '', stream() {} }), TypeError);
    assert.throws(() => registry.register({ id: 'no-stream' }), TypeError);
    assert.deepEqual(registry.list(), []);
});

test('registries are separate from each other', () => {
    const a = createEngineRegistry();
    const b = createEngineRegistry();
    a.register(fakeEngine('only-in-a'));

    assert.equal(a.has('only-in-a'), true);
    assert.equal(b.has('only-in-a'), false);
});

test('an engine from the registry follows the event contract', async () => {
    const registry = createEngineRegistry();
    registry.register(createMockEngine({ delayMs: 0 }));

    const events = [];
    for await (const event of registry.get('mock').stream([{ role: 'user', content: 'hi' }])) {
        events.push(event);
    }

    assert.ok(events.length > 1);
    assert.deepEqual(events.at(-1), { type: 'done' });
});

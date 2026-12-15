const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEngines } = require('../src/engines');

test('mock config gives only the mock engine, as the default', () => {
    const { registry, defaultEngineId } = buildEngines({ provider: 'mock' });
    assert.deepEqual(registry.list(), ['mock']);
    assert.equal(defaultEngineId, 'mock');
});

test('custom config adds the custom engine and makes it the default', () => {
    const { registry, defaultEngineId } = buildEngines({
        provider: 'custom',
        customUrl: 'http://127.0.0.1:9/chat',
        customApiKey: '',
        customTimeoutMs: 1000,
    });
    assert.deepEqual(registry.list(), ['mock', 'custom']);
    assert.equal(defaultEngineId, 'custom');
});

test('anthropic config adds the anthropic engine and makes it the default', () => {
    const { registry, defaultEngineId } = buildEngines({
        provider: 'anthropic',
        apiKey: 'fake',
        model: 'm',
    });
    assert.deepEqual(registry.list(), ['mock', 'anthropic']);
    assert.equal(defaultEngineId, 'anthropic');
});

test('openai-compatible config adds that engine and makes it the default', () => {
    const { registry, defaultEngineId } = buildEngines({
        provider: 'openai-compatible',
        compatUrl: 'http://127.0.0.1:9/v1',
        compatModel: 'llama3.1',
        compatApiKey: '',
        compatTimeoutMs: 1000,
    });
    assert.deepEqual(registry.list(), ['mock', 'openai-compatible']);
    assert.equal(defaultEngineId, 'openai-compatible');
});

test('an unknown provider fails right away', () => {
    assert.throws(() => buildEngines({ provider: 'nope' }), /no engine for provider: nope/);
});

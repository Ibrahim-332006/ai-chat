const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EngineError, ENGINE_ERROR_CODES, isEngineError } = require('../src/engines/errors');

test('EngineError keeps the code, engine and cause', () => {
    const cause = new Error('socket hang up');
    const err = new EngineError(ENGINE_ERROR_CODES.UNAVAILABLE, 'engine is down', {
        engine: 'anthropic',
        cause,
    });

    assert.equal(err.name, 'EngineError');
    assert.equal(err.message, 'engine is down');
    assert.equal(err.code, 'ENGINE_UNAVAILABLE');
    assert.equal(err.engine, 'anthropic');
    assert.equal(err.cause, cause);
});

test('EngineError is a 502 handled like AiProviderError', () => {
    const err = new EngineError(ENGINE_ERROR_CODES.TIMEOUT, 'too slow');
    assert.equal(err.status, 502);
    assert.equal(err.isAiProviderError, true);
    assert.ok(err instanceof Error);
});

test('EngineError rejects an unknown code', () => {
    assert.throws(() => new EngineError('ENGINE_TIMOUT', 'typo'), TypeError);
});

test('isEngineError tells engine errors from other errors', () => {
    assert.equal(isEngineError(new EngineError(ENGINE_ERROR_CODES.BAD_RESPONSE, 'x')), true);
    assert.equal(isEngineError(new Error('x')), false);
});

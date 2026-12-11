// One error type for every AI engine (see docs/adr/0001-engine-architecture.md)
const ENGINE_ERROR_CODES = Object.freeze({
    UNAVAILABLE: 'ENGINE_UNAVAILABLE', // the engine could not be reached
    TIMEOUT: 'ENGINE_TIMEOUT', // the engine took too long
    BAD_RESPONSE: 'ENGINE_BAD_RESPONSE', // the engine answered with something we can't use
});

const KNOWN_CODES = new Set(Object.values(ENGINE_ERROR_CODES));

class EngineError extends Error {
    constructor(code, message, { engine, cause } = {}) {
        if (!KNOWN_CODES.has(code)) throw new TypeError(`unknown engine error code: ${code}`);
        super(message, { cause });
        this.name = 'EngineError';
        this.code = code;
        this.engine = engine; // which engine failed, e.g. 'anthropic'
        this.status = 502; // Bad Gateway: the problem is in the engine, not in the request
        this.isAiProviderError = true; // same flag as AiProviderError, so error handling stays the same
    }
}

function isEngineError(err) {
    return err instanceof EngineError;
}

module.exports = { EngineError, ENGINE_ERROR_CODES, isEngineError };

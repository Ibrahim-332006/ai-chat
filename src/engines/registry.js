// Keeps the engines by id (see docs/adr/0001-engine-architecture.md)
// engine = { id, stream(messages, { system, signal }) }
function createEngineRegistry() {
    const engines = new Map(); // private: only reachable through the functions below

    function register(engine) {
        if (!engine || typeof engine.id !== 'string' || engine.id === '') {
            throw new TypeError('an engine needs a non-empty string id');
        }
        if (typeof engine.stream !== 'function') {
            throw new TypeError(`engine ${engine.id} needs a stream function`);
        }
        if (engines.has(engine.id)) {
            throw new Error(`engine already registered: ${engine.id}`);
        }
        engines.set(engine.id, engine);
        return engine;
    }

    function get(id) {
        const engine = engines.get(id);
        if (!engine) throw new Error(`unknown engine: ${id}`);
        return engine;
    }

    return {
        register,
        get,
        has: (id) => engines.has(id),
        list: () => [...engines.keys()],
    };
}

module.exports = { createEngineRegistry };

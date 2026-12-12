const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');
const { createEngineRegistry } = require('./registry');
const { createMockEngine } = require('./mock');
const { createAnthropicEngine } = require('./anthropic');
const { createCustomEngine } = require('./custom');
const { createOpenAiCompatibleEngine } = require('./openai-compatible');

// The only place that turns the config into engines
function buildEngines(ai = config.ai) {
    const registry = createEngineRegistry();
    registry.register(createMockEngine());

    if (ai.provider === 'anthropic') {
        const client = new Anthropic({ apiKey: ai.apiKey });
        registry.register(createAnthropicEngine({ client, model: ai.model }));
    }
    if (ai.provider === 'custom') {
        registry.register(
            createCustomEngine({
                url: ai.customUrl,
                apiKey: ai.customApiKey,
                timeoutMs: ai.customTimeoutMs,
            })
        );
    }
    if (ai.provider === 'openai-compatible') {
        registry.register(
            createOpenAiCompatibleEngine({
                baseUrl: ai.compatUrl,
                model: ai.compatModel,
                apiKey: ai.compatApiKey,
                timeoutMs: ai.compatTimeoutMs,
            })
        );
    }

    if (!registry.has(ai.provider)) throw new Error(`no engine for provider: ${ai.provider}`);
    return { registry, defaultEngineId: ai.provider };
}

let defaults; // built on first use, from the real config

function defaultEngine() {
    defaults ??= buildEngines();
    return defaults.registry.get(defaults.defaultEngineId);
}

module.exports = { buildEngines, defaultEngine };

const config = require('./config');

class AiProviderError extends Error {
    constructor(message) {
        super(message);
        this.name = 'AiProviderError';
        this.status = 502;
        this.isAiProviderError = true;
    }
}

// ---- Adapter: the only part that depends on the model's API ----
// Adjust these two functions once the real contract is known.
function buildBody(messages, system) {
    return system ? { messages, system } : { messages };
}

function extractReply(data) {
    if (typeof data?.reply !== 'string') {
        throw new AiProviderError('custom model returned no reply');
    }
    return data.reply;
}
// -----------------------------------------------------------------

// system: the full system prompt (the base prompt plus the user's instructions)
async function askCustom(messages, signal, system = '') {
    const { customUrl, customApiKey, customTimeoutMs } = config.ai;
    const timeout = AbortSignal.timeout(customTimeoutMs);

    let res;
    try {
        res = await fetch(customUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true', // free ngrok tunnels may show a warning page
                ...(customApiKey ? { Authorization: `Bearer ${customApiKey}` } : {}),
            },
            body: JSON.stringify(buildBody(messages, system)),
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
    } catch (err) {
        if (signal?.aborted) throw err; // the client stopped the reply: let the abort pass
        throw new AiProviderError(`custom model request failed: ${err.message}`);
    }

    if (!res.ok) throw new AiProviderError(`custom model answered ${res.status}`);

    let data;
    try {
        data = await res.json();
    } catch {
        throw new AiProviderError('custom model returned invalid JSON');
    }
    return extractReply(data);
}

// The model answers in one piece for now, so the reply is cut into words
// to keep the same streaming behaviour as the other providers.
async function* streamCustom(messages, signal, system = '') {
    const reply = await askCustom(messages, signal, system);
    for (const piece of reply.split(/(?<= )/)) {
        if (signal?.aborted) return;
        yield piece;
    }
}

module.exports = { askCustom, streamCustom, AiProviderError };

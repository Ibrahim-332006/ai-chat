const Anthropic = require('@anthropic-ai/sdk');
const { EngineError, ENGINE_ERROR_CODES } = require('./errors');
const { textFile } = require('./plain-text');

// Claude reads images and PDF directly: each file becomes a content block before the text
function fileBlock(file) {
    if (file.kind === 'text') return { type: 'text', text: textFile(file) };
    const source = { type: 'base64', media_type: file.mime, data: file.data.toString('base64') };
    return { type: file.kind === 'pdf' ? 'document' : 'image', source };
}

function toAnthropic(messages) {
    return messages.map(({ role, content, files = [] }) => {
        if (!files.length) return { role, content };
        const blocks = files.map(fileBlock);
        if (content) blocks.push({ type: 'text', text: content });
        return { role, content: blocks };
    });
}

// Any SDK error becomes an EngineError with one of the shared codes
function toEngineError(err) {
    const options = { engine: 'anthropic', cause: err };
    // The timeout check comes first: a timeout error is also a connection error
    if (err instanceof Anthropic.APIConnectionTimeoutError) {
        return new EngineError(ENGINE_ERROR_CODES.TIMEOUT, 'anthropic timed out', options);
    }
    if (err instanceof Anthropic.APIConnectionError || err?.status === 429 || err?.status >= 500) {
        return new EngineError(ENGINE_ERROR_CODES.UNAVAILABLE, 'anthropic is unavailable', options);
    }
    const status = err?.status ? ` (${err.status})` : '';
    return new EngineError(
        ENGINE_ERROR_CODES.BAD_RESPONSE,
        `anthropic request failed${status}`,
        options
    );
}

// client: an Anthropic SDK client (a fake one in tests)
function createAnthropicEngine({ client, model, maxTokens = 1024 }) {
    if (!client) throw new TypeError('anthropic engine needs a client');

    return {
        id: 'anthropic',
        async *stream(messages, { system, signal } = {}) {
            try {
                const stream = await client.messages.create(
                    {
                        model,
                        max_tokens: maxTokens,
                        ...(system ? { system } : {}),
                        messages: toAnthropic(messages),
                        stream: true,
                    },
                    { signal }
                );
                for await (const event of stream) {
                    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
                        yield { type: 'text', text: event.delta.text };
                    }
                }
            } catch (err) {
                if (signal?.aborted) throw err; // the user stopped the reply: not an engine failure
                throw toEngineError(err);
            }
            if (signal?.aborted) return;
            yield { type: 'done' };
        },
    };
}

module.exports = { createAnthropicEngine, toAnthropic };

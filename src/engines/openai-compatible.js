const { TextDecoderStream } = require('node:stream/web');
const { EngineError, ENGINE_ERROR_CODES } = require('./errors');
const { toPlainText } = require('./plain-text');

const { UNAVAILABLE, TIMEOUT, BAD_RESPONSE } = ENGINE_ERROR_CODES;

// Reads an SSE body and yields what comes after each `data:`
async function* sseData(body) {
    let buffer = '';
    for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk;
        const lines = buffer.split('\n');
        buffer = lines.pop(); // a line can be cut between two chunks
        for (const line of lines) {
            if (line.startsWith('data:')) yield line.slice(5).trim();
        }
    }
    if (buffer.startsWith('data:')) yield buffer.slice(5).trim();
}

// For any server with an OpenAI-style /v1/chat/completions (Ollama, vLLM, ...)
function createOpenAiCompatibleEngine({
    baseUrl,
    model,
    apiKey,
    timeoutMs = 120_000,
    fetchImpl = fetch,
}) {
    if (!URL.canParse(baseUrl)) throw new TypeError('openai-compatible engine needs a valid url');
    if (!model) throw new TypeError('openai-compatible engine needs a model');
    const url = new URL('chat/completions', baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);

    const fail = (code, message, cause) =>
        new EngineError(code, message, { engine: 'openai-compatible', cause });

    return {
        id: 'openai-compatible',
        async *stream(messages, { system, signal } = {}) {
            const timeout = AbortSignal.timeout(timeoutMs);
            // The user's stop passes as it is; otherwise it is a timeout or `code`
            const rethrow = (err, code, message) => {
                if (signal?.aborted) return err;
                if (timeout.aborted)
                    return fail(TIMEOUT, `model took longer than ${timeoutMs}ms`, err);
                return fail(code, message, err);
            };

            let res;
            try {
                res = await fetchImpl(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
                    },
                    body: JSON.stringify({
                        model,
                        stream: true,
                        messages: [
                            ...(system ? [{ role: 'system', content: system }] : []),
                            ...toPlainText(messages),
                        ],
                    }),
                    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
                });
            } catch (err) {
                throw rethrow(err, UNAVAILABLE, 'model could not be reached');
            }

            if (!res.ok) {
                const code = res.status === 429 || res.status >= 500 ? UNAVAILABLE : BAD_RESPONSE;
                throw fail(code, `model answered ${res.status}`);
            }

            try {
                for await (const data of sseData(res.body)) {
                    if (data === '[DONE]') {
                        yield { type: 'done' };
                        return;
                    }
                    let chunk;
                    try {
                        chunk = JSON.parse(data);
                    } catch (err) {
                        throw fail(BAD_RESPONSE, 'model sent an invalid chunk', err);
                    }
                    const text = chunk?.choices?.[0]?.delta?.content;
                    if (typeof text === 'string' && text) yield { type: 'text', text };
                }
            } catch (err) {
                if (err instanceof EngineError) throw err;
                throw rethrow(err, UNAVAILABLE, 'the stream broke');
            }

            if (signal?.aborted) return;
            throw fail(BAD_RESPONSE, 'stream ended without [DONE]');
        },
    };
}

module.exports = { createOpenAiCompatibleEngine };

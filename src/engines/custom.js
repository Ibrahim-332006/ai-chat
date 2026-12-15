const { EngineError, ENGINE_ERROR_CODES } = require('./errors');
const { toPlainText } = require('./plain-text');

const { UNAVAILABLE, TIMEOUT, BAD_RESPONSE } = ENGINE_ERROR_CODES;

// ---- The only part that depends on the model's API ----
function buildBody(messages, system) {
    return system ? { messages, system } : { messages };
}

function extractReply(data) {
    return typeof data?.reply === 'string' ? data.reply : null;
}
// ---------------------------------------------------------

// fetchImpl: the real fetch in the app, a fake one in tests
function createCustomEngine({ url, apiKey, timeoutMs = 60_000, fetchImpl = fetch }) {
    if (!URL.canParse(url)) throw new TypeError('custom engine needs a valid url');

    const fail = (code, message, cause) =>
        new EngineError(code, message, { engine: 'custom', cause });

    async function ask(messages, { system, signal }) {
        const timeout = AbortSignal.timeout(timeoutMs);

        // The user's stop passes as it is; otherwise it is a timeout or `code`
        const rethrow = (err, code, message) => {
            if (signal?.aborted) return err;
            if (timeout.aborted) {
                return fail(TIMEOUT, `custom model took longer than ${timeoutMs}ms`, err);
            }
            return fail(code, message, err);
        };

        let res;
        try {
            res = await fetchImpl(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'ngrok-skip-browser-warning': 'true', // free ngrok tunnels may show a warning page
                    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
                },
                body: JSON.stringify(buildBody(toPlainText(messages), system)),
                signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            });
        } catch (err) {
            throw rethrow(err, UNAVAILABLE, 'custom model could not be reached');
        }

        if (!res.ok) {
            const code = res.status === 429 || res.status >= 500 ? UNAVAILABLE : BAD_RESPONSE;
            throw fail(code, `custom model answered ${res.status}`);
        }

        let data;
        try {
            data = await res.json();
        } catch (err) {
            throw rethrow(err, BAD_RESPONSE, 'custom model returned invalid JSON');
        }

        const reply = extractReply(data);
        if (reply === null) throw fail(BAD_RESPONSE, 'custom model returned no reply');
        return reply;
    }

    return {
        id: 'custom',
        // The model answers in one piece, so the reply is cut into words
        async *stream(messages, { system, signal } = {}) {
            const reply = await ask(messages, { system, signal });
            for (const piece of reply.split(/(?<= )/)) {
                if (signal?.aborted) return;
                yield { type: 'text', text: piece };
            }
            if (signal?.aborted) return;
            yield { type: 'done' };
        },
    };
}

module.exports = { createCustomEngine };

const { toPlainText } = require('./plain-text');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function mockText(messages) {
    const last = messages[messages.length - 1];
    return `You said: "${last.content}". This is a simulated answer (no API key set). Context: ${messages.length} message(s).`;
}

// A fake engine with no network: answers word by word. Use delayMs: 0 in tests.
function createMockEngine({ delayMs = 100 } = {}) {
    return {
        id: 'mock',
        async *stream(messages, { signal } = {}) {
            for (const word of mockText(toPlainText(messages)).split(/(?<= )/)) {
                if (signal?.aborted) return;
                if (delayMs) await sleep(delayMs);
                yield { type: 'text', text: word };
            }
            if (signal?.aborted) return;
            yield { type: 'done' };
        },
    };
}

module.exports = { createMockEngine };

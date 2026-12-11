const { defaultEngine } = require('./engines');

const SYSTEM = [
    'You are a helpful, friendly assistant in a chat app.',
    'Reply in the same language the user writes in.',
    'Be clear and concise, and use Markdown (lists, code blocks) when it helps.',
    'Text files the user attaches appear in their message between marker lines.',
    'If you are not sure about something, say so instead of guessing.',
].join(' ');

// The user's own instructions (if any) are added after the base prompt
function systemPrompt(instructions) {
    return instructions
        ? `${SYSTEM}\n\nThe user's own instructions for you:\n${instructions}`
        : SYSTEM;
}

// Yields text pieces as they arrive. The controller still builds the SSE events
// (until A.3 step 7, when it reads the engine events itself).
// messages: [{ role, content: string, files?: [{ kind, mime, name, data: Buffer }] }]
async function* streamAI(messages, signal, { instructions = '' } = {}) {
    const engine = defaultEngine();
    const options = { system: systemPrompt(instructions), signal };
    for await (const event of engine.stream(messages, options)) {
        if (event.type === 'text') yield event.text;
    }
}

// The whole reply at once, built from the same stream
async function askAI(messages, { instructions = '' } = {}) {
    let reply = '';
    for await (const text of streamAI(messages, undefined, { instructions })) reply += text;
    return reply;
}

module.exports = { askAI, streamAI };

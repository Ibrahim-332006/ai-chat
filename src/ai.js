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

// Yields the engine events as they are: { type: 'text', text }, then { type: 'done' }
// messages: [{ role, content: string, files?: [{ kind, mime, name, data: Buffer }] }]
async function* streamEvents(messages, signal, { instructions = '' } = {}) {
    yield* defaultEngine().stream(messages, { system: systemPrompt(instructions), signal });
}

// The whole reply at once (POST /messages and the terminal chat)
async function askAI(messages, { instructions = '' } = {}) {
    let reply = '';
    for await (const event of streamEvents(messages, undefined, { instructions })) {
        if (event.type === 'text') reply += event.text;
    }
    return reply;
}

module.exports = { askAI, streamEvents };

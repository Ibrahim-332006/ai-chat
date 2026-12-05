const Anthropic = require('@anthropic-ai/sdk');
const config = require('./config');
const custom = require('./ai-custom');

const MODEL = config.ai.model;
const SYSTEM = 'You are a helpful assistant. Reply in the same language the user writes in.';

const client =
    config.ai.provider === 'anthropic' ? new Anthropic({ apiKey: config.ai.apiKey }) : null;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The user's own instructions (if any) are added after the base prompt
function systemPrompt(instructions) {
    return instructions
        ? `${SYSTEM}\n\nThe user's own instructions for you:\n${instructions}`
        : SYSTEM;
}

function mockText(messages) {
    const last = messages[messages.length - 1];
    return `You said: "${last.content}". This is a simulated answer (no API key set). Context: ${messages.length} message(s).`;
}

async function mockAI(messages) {
    await sleep(800);
    return mockText(messages);
}

async function* mockStream(messages, signal) {
    for (const word of mockText(messages).split(/(?<= )/)) {
        if (signal?.aborted) return;
        await sleep(100);
        yield word;
    }
}

// messages: [{ role: 'user' | 'assistant', content: string }]
async function askAI(messages, { instructions = '' } = {}) {
    if (config.ai.provider === 'custom') {
        return custom.askCustom(messages, undefined, instructions);
    }
    if (!client) return mockAI(messages);

    const response = await client.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt(instructions),
        messages,
    });

    return response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('');
}

// Yields text pieces as they arrive
async function* streamAI(messages, signal, { instructions = '' } = {}) {
    if (config.ai.provider === 'custom') {
        yield* custom.streamCustom(messages, signal, instructions);
        return;
    }

    if (!client) {
        yield* mockStream(messages, signal);
        return;
    }

    const stream = await client.messages.create(
        {
            model: MODEL,
            max_tokens: 1024,
            system: systemPrompt(instructions),
            messages,
            stream: true,
        },
        { signal }
    );

    for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            yield event.delta.text;
        }
    }
}

module.exports = { askAI, streamAI };

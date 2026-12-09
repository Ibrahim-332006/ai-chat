const Anthropic = require('@anthropic-ai/sdk');
const config = require('./config');
const custom = require('./ai-custom');

const MODEL = config.ai.model;
const SYSTEM = [
    'You are a helpful, friendly assistant in a chat app.',
    'Reply in the same language the user writes in.',
    'Be clear and concise, and use Markdown (lists, code blocks) when it helps.',
    'Text files the user attaches appear in their message between marker lines.',
    'If you are not sure about something, say so instead of guessing.',
].join(' ');

const client =
    config.ai.provider === 'anthropic' ? new Anthropic({ apiKey: config.ai.apiKey }) : null;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The user's own instructions (if any) are added after the base prompt
function systemPrompt(instructions) {
    return instructions
        ? `${SYSTEM}\n\nThe user's own instructions for you:\n${instructions}`
        : SYSTEM;
}

// A text file is pasted into the message between two marker lines
function textFile(file) {
    return `--- file: ${file.name} ---\n${file.data.toString('utf8')}\n--- end of file ---`;
}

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

function describeFile(file) {
    if (file.kind === 'text') return textFile(file);
    return `[attached ${file.kind === 'pdf' ? 'PDF' : 'image'}: ${file.name}]`;
}

// The custom model and the mock only take text: text files are pasted in,
// images and PDF are only named
function toPlainText(messages) {
    return messages.map(({ role, content, files = [] }) => ({
        role,
        content: [...files.map(describeFile), content].filter(Boolean).join('\n\n'),
    }));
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

// messages: [{ role, content: string, files?: [{ kind, mime, name, data: Buffer }] }]
async function askAI(messages, { instructions = '' } = {}) {
    if (config.ai.provider === 'custom') {
        return custom.askCustom(toPlainText(messages), undefined, systemPrompt(instructions));
    }
    if (!client) return mockAI(toPlainText(messages));

    const response = await client.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt(instructions),
        messages: toAnthropic(messages),
    });

    return response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('');
}

// Yields text pieces as they arrive
async function* streamAI(messages, signal, { instructions = '' } = {}) {
    if (config.ai.provider === 'custom') {
        yield* custom.streamCustom(toPlainText(messages), signal, systemPrompt(instructions));
        return;
    }

    if (!client) {
        yield* mockStream(toPlainText(messages), signal);
        return;
    }

    const stream = await client.messages.create(
        {
            model: MODEL,
            max_tokens: 1024,
            system: systemPrompt(instructions),
            messages: toAnthropic(messages),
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

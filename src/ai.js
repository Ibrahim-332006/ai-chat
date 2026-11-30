const Anthropic = require('@anthropic-ai/sdk');

const MODEL = process.env.AI_MODEL || 'claude-sonnet-4-5';
const SYSTEM = 'You are a helpful assistant. Reply in the same language the user writes in.';

// من غير مفتاح بنرجع للـ AI الوهمي، فالمشروع يفضل شغال
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function mockAI(messages) {
    await sleep(800);
    const last = messages[messages.length - 1];
    return `You said: "${last.content}"`;
}

// messages: [{ role: 'user' | 'assistant', content: string }]
async function askAI(messages) {
    if (!client) return mockAI(messages);

    const response = await client.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM,
        messages,
    });

    return response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('');
}

module.exports = { askAI };
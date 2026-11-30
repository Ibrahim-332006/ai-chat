const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// messages: [{ role: 'user' | 'assistant', content: string }]
async function askAI(messages) {
    await sleep(800); // نحاكي إن الرد بيتأخر زي أي API حقيقي
    const last = messages[messages.length - 1];
    return `You said: "${last.content}"`;
}

module.exports = { askAI };
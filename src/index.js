const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');
const { askAI } = require('./ai');
const { loadHistory, saveHistory } = require('./storage');

async function main() {
    const rl = readline.createInterface({ input, output });
    const messages = await loadHistory();

    console.log(`Loaded ${messages.length} messages. Commands: /clear  /exit`);

    while (true) {
        const text = (await rl.question('you> ')).trim();
        if (!text) continue;
        if (text === '/exit') break;
        if (text === '/clear') {
            messages.length = 0;
            await saveHistory(messages);
            console.log('History cleared.');
            continue;
        }

        messages.push({ role: 'user', content: text });
        try {
            const reply = await askAI(messages);
            messages.push({ role: 'assistant', content: reply });

            console.log(`ai> ${reply}`);
            await saveHistory(messages);
        } catch (err) {
            messages.pop(); // نشيل رسالة المستخدم اللي فشلت عشان التاريخ يفضل سليم
            console.error(`ai> [error] ${err.apiMessage || err.message}`);
        }
    }

    rl.close();
}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
const fs = require('node:fs/promises');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'data', 'history.json');

async function loadHistory() {
    try {
        return JSON.parse(await fs.readFile(FILE, 'utf8'));
    } catch (err) {
        if (err.code === 'ENOENT') return []; // الملف لسه مش موجود
        throw err;
    }
}

async function saveHistory(messages) {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(messages, null, 2));
}

module.exports = { loadHistory, saveHistory };

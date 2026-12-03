const config = require('./config');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[config.logLevel] ?? LEVELS.info;

// Errors don't serialize with JSON.stringify, so convert them to plain objects
function serialize(value) {
    if (value instanceof Error) {
        return { name: value.name, message: value.message, stack: value.stack };
    }
    return value;
}

function write(level, msg, fields = {}) {
    if (LEVELS[level] < threshold) return;

    const entry = { level, time: new Date().toISOString(), msg };
    for (const [key, value] of Object.entries(fields)) entry[key] = serialize(value);

    const line = JSON.stringify(entry);
    if (level === 'error' || level === 'warn') console.error(line);
    else console.log(line);
}

module.exports = {
    debug: (msg, fields) => write('debug', msg, fields),
    info: (msg, fields) => write('info', msg, fields),
    warn: (msg, fields) => write('warn', msg, fields),
    error: (msg, fields) => write('error', msg, fields),
};

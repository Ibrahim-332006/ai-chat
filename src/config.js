const { z } = require('zod');

const DEFAULT_MODEL = 'claude-sonnet-5-5';

const schema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    ANTHROPIC_API_KEY: z.string().trim().default(''),
    AI_MODEL: z.string().trim().min(1).default(DEFAULT_MODEL),
    AI_PROVIDER: z
        .enum(['auto', 'mock', 'anthropic', 'custom', 'openai-compatible'])
        .default('auto'),
    CUSTOM_AI_URL: z.string().trim().default(''),
    CUSTOM_AI_API_KEY: z.string().trim().default(''),
    CUSTOM_AI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60000),
    OPENAI_COMPAT_URL: z.string().trim().default(''),
    OPENAI_COMPAT_MODEL: z.string().trim().default(''),
    OPENAI_COMPAT_API_KEY: z.string().trim().default(''),
    OPENAI_COMPAT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(120000),
    CORS_ORIGINS: z.string().default(''),
    RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(30),
    DB_PATH: z.string().trim().default('data/ai-chat.db'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(10),
});

// A line like `PORT=` in .env gives an empty string: treat it as "not set"
const raw = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));

function fail(message) {
    console.error(`Invalid configuration:\n  - ${message}`);
    process.exit(1);
}

const result = schema.safeParse(raw);
if (!result.success) {
    const problems = result.error.issues
        .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
        .join('\n');
    console.error(`Invalid configuration:\n${problems}`);
    process.exit(1);
}

const env = result.data;
const corsOrigins = env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

if (env.NODE_ENV === 'production' && corsOrigins.length === 0) {
    fail('CORS_ORIGINS is required when NODE_ENV=production');
}

// auto: use Claude when there is a key, otherwise the built-in mock
let provider = env.AI_PROVIDER;
if (provider === 'auto') provider = env.ANTHROPIC_API_KEY ? 'anthropic' : 'mock';

if (provider === 'anthropic' && !env.ANTHROPIC_API_KEY) {
    fail('ANTHROPIC_API_KEY is required when AI_PROVIDER=anthropic');
}
if (provider === 'custom' && !URL.canParse(env.CUSTOM_AI_URL)) {
    fail('CUSTOM_AI_URL must be a valid URL when AI_PROVIDER=custom');
}
if (provider === 'openai-compatible') {
    if (!URL.canParse(env.OPENAI_COMPAT_URL)) {
        fail('OPENAI_COMPAT_URL must be a valid URL when AI_PROVIDER=openai-compatible');
    }
    if (!env.OPENAI_COMPAT_MODEL) {
        fail('OPENAI_COMPAT_MODEL is required when AI_PROVIDER=openai-compatible');
    }
}

module.exports = Object.freeze({
    env: env.NODE_ENV,
    port: env.PORT,
    ai: Object.freeze({
        provider,
        apiKey: env.ANTHROPIC_API_KEY,
        model: env.AI_MODEL,
        customUrl: env.CUSTOM_AI_URL,
        customApiKey: env.CUSTOM_AI_API_KEY,
        customTimeoutMs: env.CUSTOM_AI_TIMEOUT_MS,
        compatUrl: env.OPENAI_COMPAT_URL,
        compatModel: env.OPENAI_COMPAT_MODEL,
        compatApiKey: env.OPENAI_COMPAT_API_KEY,
        compatTimeoutMs: env.OPENAI_COMPAT_TIMEOUT_MS,
    }),
    corsOrigins,
    rateLimitPerMin: env.RATE_LIMIT_PER_MIN,
    db: Object.freeze({ path: env.DB_PATH }),
    logLevel: env.LOG_LEVEL,
    authRateLimitPerMin: env.AUTH_RATE_LIMIT_PER_MIN,
});

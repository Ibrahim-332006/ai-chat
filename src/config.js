const { z } = require('zod');

const DEFAULT_MODEL = 'claude-sonnet-5-5';

const schema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    ANTHROPIC_API_KEY: z.string().trim().default(''),
    AI_MODEL: z.string().trim().min(1).default(DEFAULT_MODEL),
    CORS_ORIGINS: z.string().default(''),
    RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(30),
    DB_PATH: z.string().trim().default('data/ai-chat.db'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(10),
});

// A line like `PORT=` in .env gives an empty string: treat it as "not set"
const raw = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));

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
    console.error('Invalid configuration:\n  - CORS_ORIGINS is required when NODE_ENV=production');
    process.exit(1);
}

module.exports = Object.freeze({
    env: env.NODE_ENV,
    port: env.PORT,
    ai: Object.freeze({ apiKey: env.ANTHROPIC_API_KEY, model: env.AI_MODEL }),
    corsOrigins,
    rateLimitPerMin: env.RATE_LIMIT_PER_MIN,
    db: Object.freeze({ path: env.DB_PATH }),
    logLevel: env.LOG_LEVEL,
    authRateLimitPerMin: env.AUTH_RATE_LIMIT_PER_MIN,
});

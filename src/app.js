const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/auth.routes');
const chatRoutes = require('./routes/chat.routes');
const { notFound, errorHandler } = require('./middleware/errors');
const conversationsRoutes = require('./routes/conversations.routes');
const logger = require('./logger');
const app = express();
app.disable('x-powered-by');

// Security headers
app.use(helmet());

// CORS: set CORS_ORIGINS env var in production (comma-separated)
app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : true }));

// Logging first (so we catch JSON parse failures too)
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        logger.info('request', {
            method: req.method,
            url: req.originalUrl,
            status: res.statusCode,
            durationMs: Date.now() - start,
        });
    });
    next();
});

// Body parser with explicit size limit
app.use(express.json({ limit: '10kb' }));

// Rate limiting: AI calls cost money
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.rateLimitPerMin,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method !== 'POST',
    message: { error: 'Too many requests, please slow down.' },
});

// Stricter limit on register/login (slows down password guessing)
const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.authRateLimitPerMin,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method !== 'POST',
    message: { error: 'Too many attempts, please try again later.' },
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/chat', aiLimiter, chatRoutes);
app.use('/api/conversations', aiLimiter, conversationsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

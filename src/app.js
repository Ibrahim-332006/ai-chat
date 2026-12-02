const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const chatRoutes = require('./routes/chat.routes');
const { notFound, errorHandler } = require('./middleware/errors');
const conversationsRoutes = require('./routes/conversations.routes');
const app = express();
app.disable('x-powered-by');

// Security headers
app.use(helmet());

// CORS — set CORS_ORIGINS env var in production (comma-separated)
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true }));

// Logging first (so we catch JSON parse failures too)
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
});

// Body parser with explicit size limit
app.use(express.json({ limit: '10kb' }));

// Rate limiting — AI calls cost money
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_PER_MIN) || 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please slow down.' },
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/chat', aiLimiter, chatRoutes);
app.use('/api/conversations', aiLimiter, conversationsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;

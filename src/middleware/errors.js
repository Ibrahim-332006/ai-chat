const Anthropic = require('@anthropic-ai/sdk');
const logger = require('../logger');

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function notFound(req, res, next) {
    next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, _next) {
    // express.json() بيحط type = 'entity.parse.failed' لما الـ JSON بايظ
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON body' });
    }

    // أخطاء الـ AI provider: نسجلها عندنا ونرد للعميل برسالة عامة
    if (err instanceof Anthropic.APIError || err.isAiProviderError) {
        logger.error('AI provider error', { status: err.status, message: err.message });
        return res.status(502).json({ error: 'AI service error' });
    }

    const status = err.status || 500;
    if (status >= 500) logger.error('Internal server error', { err });
    res.status(status).json({
        error: status >= 500 ? 'Internal server error' : err.message,
    });
}

module.exports = { HttpError, notFound, errorHandler };

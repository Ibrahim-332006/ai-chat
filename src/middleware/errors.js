const Anthropic = require('@anthropic-ai/sdk');

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function notFound(req, res, next) {
    next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// لازم 4 parameters عشان Express يعرف إنه error handler
function errorHandler(err, req, res, next) {
    // express.json() بيحط type = 'entity.parse.failed' لما الـ JSON بايظ
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON body' });
    }

    // أخطاء الـ AI provider: نسجلها عندنا ونرد للعميل برسالة عامة
    if (err instanceof Anthropic.APIError) {
        console.error('AI provider error:', err.status, err.message);
        return res.status(502).json({ error: 'AI service error' });
    }

    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
        error: status >= 500 ? 'Internal server error' : err.message,
    });
}

module.exports = { HttpError, notFound, errorHandler };

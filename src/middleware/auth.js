const { HttpError } = require('./errors');
const users = require('../store/users');

// Expects: Authorization: Bearer <token>. Sets req.user and req.token.
function requireAuth(req, res, next) {
    const match = /^Bearer (.+)$/i.exec(req.get('authorization') || '');
    const token = match ? match[1].trim() : '';
    const user = token ? users.findSession(token) : null;

    if (!user) return next(new HttpError(401, 'authentication required'));

    req.user = user;
    req.token = token;
    next();
}

module.exports = { requireAuth };

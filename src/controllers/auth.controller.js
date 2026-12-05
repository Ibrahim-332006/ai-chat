const { z } = require('zod');
const { HttpError } = require('../middleware/errors');
const { hashPassword, verifyPassword, DUMMY_HASH } = require('../auth');
const users = require('../store/users');

const MAX_INSTRUCTIONS = 1000;
const emailSchema = z.string().email();

function parseCredentials(body, { checkPasswordLength }) {
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email) throw new HttpError(400, 'email is required');
    if (email.length > 254 || !emailSchema.safeParse(email).success) {
        throw new HttpError(400, 'email is invalid');
    }
    if (!password) throw new HttpError(400, 'password is required');
    if (checkPasswordLength && password.length < 8) {
        throw new HttpError(400, 'password must be at least 8 characters');
    }
    if (password.length > 128) throw new HttpError(400, 'password is too long (max 128)');

    return { email, password };
}

async function register(req, res) {
    const { email, password } = parseCredentials(req.body, { checkPasswordLength: true });

    if (users.findByEmail(email)) throw new HttpError(409, 'email is already registered');

    const user = users.createUser(email, await hashPassword(password));
    if (!user) throw new HttpError(409, 'email is already registered');

    res.status(201).json({ token: users.createSession(user.id), user });
}

async function login(req, res) {
    const { email, password } = parseCredentials(req.body, { checkPasswordLength: false });

    const found = users.findByEmail(email);
    // Always verify something, so a missing email takes as long as a wrong password
    const ok = await verifyPassword(password, found ? found.password_hash : DUMMY_HASH);
    if (!found || !ok) throw new HttpError(401, 'invalid email or password');

    const user = { id: found.id, email: found.email };
    res.json({ token: users.createSession(user.id), user });
}

function logout(req, res) {
    users.removeSession(req.token);
    res.status(204).end();
}

function me(req, res) {
    res.json({ user: { ...req.user, instructions: users.getInstructions(req.user.id) } });
}

function updateMe(req, res) {
    const value = req.body?.instructions;
    if (typeof value !== 'string') throw new HttpError(400, 'instructions must be a string');

    const instructions = value.trim();
    if (instructions.length > MAX_INSTRUCTIONS) {
        throw new HttpError(400, `instructions are too long (max ${MAX_INSTRUCTIONS})`);
    }

    users.setInstructions(req.user.id, instructions);
    res.json({ user: { ...req.user, instructions } });
}

module.exports = { register, login, logout, me, updateMe };

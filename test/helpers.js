const request = require('supertest');

let counter = 0;

// Registers a new user (unique email) and returns its token
async function registerUser(app) {
    counter += 1;
    const email = `user${counter}-${Date.now()}@example.com`;
    const res = await request(app)
        .post('/api/auth/register')
        .send({ email, password: 'password123' });
    if (res.status !== 201) throw new Error(`register failed with status ${res.status}`);
    return { token: res.body.token, user: res.body.user, email };
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { registerUser, bearer };

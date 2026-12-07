 const { test, describe } = require('node:test');
  const assert = require('node:assert');
  const request = require('supertest');

  // Must be set before the app is loaded
  process.env.DB_PATH = ':memory:';
  process.env.ANTHROPIC_API_KEY = '';
  process.env.LOG_LEVEL = 'error';
  process.env.RATE_LIMIT_PER_MIN = '1000';
  process.env.AUTH_RATE_LIMIT_PER_MIN = '1000';
  const app = require('../src/app');

  describe('GET /api/health', () => {
      test('returns 200 with ok status', async () => {
          const res = await request(app).get('/api/health');
          assert.strictEqual(res.status, 200);
          assert.deepStrictEqual(res.body, { status: 'ok' });
      });
  });

  describe('Unknown route', () => {
      test('returns 404', async () => {
          const res = await request(app).get('/api/nope');
          assert.strictEqual(res.status, 404);
      });
  });
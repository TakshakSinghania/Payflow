import request from 'supertest';

jest.mock('../services/payment.service');
jest.mock('../config/database', () => ({
  pool: { query: jest.fn() },
  query: jest.fn().mockResolvedValue({ rows: [{ count: '0' }] }),
}));
jest.mock('../config/redis', () => ({
  redis: {
    status: 'ready',
    incr: jest.fn().mockResolvedValue(1),
    pexpire: jest.fn().mockResolvedValue(1),
    pttl: jest.fn().mockResolvedValue(60000),
  },
}));
jest.mock('../config/queue', () => ({ webhookQueue: { add: jest.fn() } }));

import { app } from '../app';
import { generateToken } from '../utils/crypto';

const auth = { Authorization: `Bearer ${generateToken({ id: 'user-1' })}` };

it('answers 400, not 500, when the request body is not valid JSON', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad');

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_BODY');
});

it.each(['/abc', '/abc/events', '/abc/deliveries'])('answers 404 for the malformed payment id in %s', async (path) => {
  const res = await request(app).get(`/api/payments${path}`).set(auth);

  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('NOT_FOUND');
});

it.each(['/payments?limit=-1', '/payments?limit=101', '/webhooks/deliveries?offset=-1', '/events?page=-1'])(
  'answers 400 for %s',
  async (path) => {
    const res = await request(app).get(`/api${path}`).set(auth);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  }
);

it('still pages through events by default', async () => {
  const res = await request(app).get('/api/events').set(auth);

  expect(res.body.data).toMatchObject({ page: 1, limit: 50 });
});

const payment = { customer_id: 'cus_1', amount: 500, currency: 'USD' };

it.each([['text'], [[1, 2]], [42]])('answers 400 when metadata is %j instead of an object', async (metadata) => {
  const res = await request(app).post('/api/payments').set(auth).send({ ...payment, metadata });

  expect(res.status).toBe(400);
});

it('answers 400 when the amount is larger than the database can store', async () => {
  const res = await request(app).post('/api/payments').set(auth).send({ ...payment, amount: 2_147_483_648 });

  expect(res.status).toBe(400);
});

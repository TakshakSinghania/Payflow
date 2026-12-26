import request from 'supertest';

jest.mock('../config/database', () => ({
  pool: { query: jest.fn().mockResolvedValue({ rows: [] }) },
  query: jest.fn(),
}));
jest.mock('../config/redis', () => ({
  redis: { status: 'ready', incr: jest.fn(), pexpire: jest.fn(), pttl: jest.fn().mockResolvedValue(60000) },
}));
jest.mock('../config/queue', () => ({ webhookQueue: { add: jest.fn() } }));

import { app } from '../app';
import { redis } from '../config/redis';

const mockRedis = redis as unknown as { status: string; incr: jest.Mock };

beforeEach(() => {
  mockRedis.status = 'ready';
  mockRedis.incr.mockReset().mockResolvedValue(1);
});

it('keeps answering while Redis is down', async () => {
  mockRedis.status = 'reconnecting';
  mockRedis.incr.mockReturnValue(new Promise(() => {})); // ioredis queues the command and never settles

  await request(app).get('/api/health').timeout(1000);
});

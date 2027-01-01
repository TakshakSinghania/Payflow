const row = {
  id: 'endpoint-1',
  user_id: 'user-1',
  url: 'https://example.com/hook',
  secret: 'whsec_abcdef123456',
  is_active: true,
  created_at: new Date(),
  updated_at: new Date(),
};
jest.mock('../config/database', () => ({ pool: { query: jest.fn(async () => ({ rows: [row] })) } }));
jest.mock('../config/queue', () => ({ webhookQueue: { add: jest.fn() } }));

import { createEndpoint, listEndpoints } from '../services/webhook.service';

it('lists endpoints with only the end of the secret', async () => {
  const [endpoint] = await listEndpoints('user-1');

  expect(endpoint).toMatchObject({ id: 'endpoint-1', url: row.url, secret_last4: '3456' });
  expect(JSON.stringify(endpoint)).not.toContain(row.secret);
});

it('still returns the full secret when an endpoint is created', async () => {
  expect((await createEndpoint('user-1', row.url)).secret).toBe(row.secret);
});

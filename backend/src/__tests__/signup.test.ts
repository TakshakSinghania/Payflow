jest.mock('../config/database', () => ({ query: jest.fn() }));

import { query } from '../config/database';
import { register } from '../services/auth.service';

const mockQuery = query as jest.Mock;

beforeEach(() => mockQuery.mockReset());

it('reports the email as taken when another sign-up wins the race', async () => {
  mockQuery
    .mockResolvedValueOnce({ rows: [] }) // the check finds nobody
    .mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' }));

  await expect(register('a@example.com', 'secret123')).rejects.toMatchObject({
    statusCode: 400,
    code: 'USER_EXISTS',
  });
});

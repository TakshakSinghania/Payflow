import { Request, Response } from 'express';

jest.mock('../config/database', () => ({ query: jest.fn() }));

import { query } from '../config/database';
import { getMetrics } from '../controllers/metrics.controller';

// pg returns COUNT and SUM as text
const answers: [RegExp, Record<string, string>[]][] = [
  [/GROUP BY currency/, [{ currency: 'INR', amount: '100000' }, { currency: 'USD', amount: '2500' }]],
  [/webhook_deliveries/, [{ total: '0', delivered: '0', failed: '0' }]],
  [/INTERVAL '7 days'/, [{ date: '2026-12-26', count: '12' }]],
  [/FROM payments/, [{ total: '12', successful: '2', failed: '0', refunded: '0', total_amount: '102500' }]],
];

const load = async () => {
  (query as jest.Mock).mockImplementation(async (sql: string) => ({
    rows: answers.find(([pattern]) => pattern.test(sql))![1],
  }));
  const json = jest.fn();
  const next = jest.fn();
  await getMetrics({ user: { id: 'user-1' } } as unknown as Request, { json } as unknown as Response, next);
  expect(next).not.toHaveBeenCalled();
  return json.mock.calls[0][0].data;
};

it('reports captured volume per currency instead of adding currencies together', async () => {
  expect((await load()).payments.volumeByCurrency).toEqual([
    { currency: 'INR', amount: 100000 },
    { currency: 'USD', amount: 2500 },
  ]);
});

it('returns daily payment counts as numbers', async () => {
  expect((await load()).dailyStats).toEqual([{ date: '2026-12-26', count: 12 }]);
});

it('asks Postgres for the day as text, so no time zone can shift it', async () => {
  await load();
  const sql = (query as jest.Mock).mock.calls.map(([text]) => text).find((text) => text.includes("INTERVAL '7 days'"));

  expect(sql).toContain("TO_CHAR(created_at, 'YYYY-MM-DD') as date");
});

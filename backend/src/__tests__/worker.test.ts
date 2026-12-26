jest.mock('bullmq', () => ({ Worker: jest.fn(() => ({ on: jest.fn() })) }));
jest.mock('../config/redis', () => ({ redis: {} }));
jest.mock('../config/database', () => ({
  query: jest.fn().mockResolvedValue({
    rows: [{ id: 'endpoint-1', url: 'https://example.com/hook', secret: 'whsec_test', is_active: true }],
  }),
}));
jest.mock('../services/simulation.service', () => ({ getFailureMode: jest.fn().mockResolvedValue(false) }));
jest.mock('../repositories/webhookDelivery.repository', () => ({
  getWebhookDeliveryById: jest.fn().mockResolvedValue({
    id: 'delivery-1',
    endpoint_id: 'endpoint-1',
    event_type: 'payment.captured',
    payment_id: 'payment-1',
    payload: { amount: 500 },
    attempt_count: 1,
  }),
  updateWebhookDelivery: jest.fn(),
}));

import { Worker } from 'bullmq';
import { updateWebhookDelivery } from '../repositories/webhookDelivery.repository';
import { processDelivery } from '../worker';

const fetchMock = jest.fn();
global.fetch = fetchMock;
const job = { data: { deliveryId: 'delivery-1' } };
/** The delivery row as the updates leave it. */
const saved = () => Object.assign({}, ...(updateWebhookDelivery as jest.Mock).mock.calls.map(([, updates]) => updates));

beforeEach(() => {
  (updateWebhookDelivery as jest.Mock).mockClear();
  fetchMock.mockReset().mockResolvedValue(new Response('ok'));
});

it('tells the receiver which event and payment a webhook is about', async () => {
  await processDelivery(job);

  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    id: 'delivery-1',
    event_type: 'payment.captured',
    payment_id: 'payment-1',
    amount: 500,
  });
});

it('clears the error of an earlier attempt once a delivery succeeds', async () => {
  await processDelivery(job);

  expect(saved()).toMatchObject({ status: 'SUCCESS', error_message: null });
});

it('saves the response of a receiver that rejects the webhook', async () => {
  fetchMock.mockResolvedValue(new Response('no such order', { status: 422 }));

  await expect(processDelivery(job)).rejects.toThrow('422');
  expect(saved()).toMatchObject({ last_response_status: 422, last_response_body: 'no such order' });
});

it('gives a receiver a time limit', async () => {
  await processDelivery(job);

  expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
});

it('delivers several webhooks at once, so one slow receiver does not hold up the rest', () => {
  const [, , options] = (Worker as unknown as jest.Mock).mock.calls[0];

  expect(options.concurrency).toBeGreaterThan(1);
});

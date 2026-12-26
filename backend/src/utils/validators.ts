import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const loginSchema = registerSchema;

export const createPaymentSchema = z.object({
  customer_id: z.string().min(1),
  amount: z.number().int().positive().max(2_147_483_647), // payments.amount is a Postgres INTEGER
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).default('INR'),
  metadata: z.record(z.unknown()).optional(),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).default(0),
  page: z.coerce.number().int().min(1).default(1),
});

export const webhookEndpointSchema = z.object({
  url: z.string().url(),
});

import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { ZodError } from 'zod';

export const errorHandler = (err: Error | any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
    return;
  }
  
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request data', details: err.issues } });
    return;
  }

  // express.json() rejects malformed and oversized bodies with their own 4xx status
  if (err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: { code: 'INVALID_BODY', message: err.message } });
    return;
  }

  logger.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
};

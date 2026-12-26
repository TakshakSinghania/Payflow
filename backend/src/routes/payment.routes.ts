import { Router } from 'express';
import { validate as isUuid } from 'uuid';
import * as paymentController from '../controllers/payment.controller';
import { authMiddleware } from '../middleware/auth';
import { idempotencyMiddleware } from '../middleware/idempotency';
import { AppError } from '../utils/errors';

const router = Router();

router.use(authMiddleware);

// Postgres refuses to compare a UUID column with text that is not a UUID
router.param('id', (_req, _res, next, id) => {
  if (!isUuid(id)) return next(new AppError(404, 'NOT_FOUND', 'Payment not found'));
  next();
});

router.post('/', idempotencyMiddleware, paymentController.createPayment);
router.get('/', paymentController.listPayments);
router.get('/:id', paymentController.getPayment);
router.get('/:id/events', paymentController.getPaymentEventsController);
router.get('/:id/deliveries', paymentController.getPaymentDeliveriesController);
router.post('/:id/authorize', paymentController.authorizePayment);
router.post('/:id/capture', paymentController.capturePayment);
router.post('/:id/cancel', paymentController.cancelPayment);
router.post('/:id/refund', paymentController.refundPayment);

export default router;

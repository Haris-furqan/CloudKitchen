import { Router } from 'express';
import { body, param } from 'express-validator';
import { verifyToken } from '../middleware/verifyToken.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { listMyOrders, markPaid, placeOrder, showOrder, updateStatus } from '../controllers/orders.js';

const router = Router();
const orderId = param('id').isInt({ min: 1 }).withMessage('Order id must be a positive integer');
const statusValues = ['placed', 'accepted', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'];

router.post('/', verifyToken, requireRole('customer'),
  body('items').isArray({ min: 1, max: 30 }).withMessage('Choose 1 to 30 menu items'),
  body('items.*.menu_item_id').isInt({ min: 1 }).withMessage('Every menu item id must be a positive integer'),
  body('items.*.quantity').isInt({ min: 1, max: 20 }).withMessage('Every quantity must be from 1 to 20'),
  body('delivery_address').isString().trim().isLength({ min: 5, max: 300 }).withMessage('Delivery address must be 5 to 300 characters'),
  body('delivery_lat').custom((value) => typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90).withMessage('Delivery latitude is invalid'),
  body('delivery_lng').custom((value) => typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180).withMessage('Delivery longitude is invalid'),
  validate, placeOrder);

router.get('/my', verifyToken, requireRole('customer'), listMyOrders);
router.get('/:id', verifyToken, requireRole('customer', 'staff', 'rider'), orderId, validate, showOrder);
router.patch('/:id/status', verifyToken, requireRole('customer', 'staff', 'rider'),
  orderId,
  body('status').isIn(statusValues).withMessage('Order status is invalid'),
  body('cooked').optional().custom((value) => typeof value === 'boolean').withMessage('Cooked must be true or false'),
  body('reason').optional().isString().isLength({ max: 500 }).withMessage('Reason must be at most 500 characters'),
  body('cashCollected').optional().custom((value) => typeof value === 'boolean').withMessage('Cash collected must be true or false'),
  validate, updateStatus);
router.patch('/:id/payment', verifyToken, requireRole('staff'),
  orderId, body('payment_status').equals('paid').withMessage('Payment status must be paid'), validate, markPaid);

export default router;

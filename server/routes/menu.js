import { Router } from 'express';
import { body, param } from 'express-validator';
import { verifyToken } from '../middleware/verifyToken.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { createMenuItem, listMenu, setAvailability, updateMenuItem } from '../controllers/menu.js';

const router = Router();
const itemId = param('id').isInt({ min: 1 }).withMessage('Menu item id must be a positive integer');
const fields = [
  body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2 to 100 characters'),
  body('category').isString().trim().isLength({ min: 2, max: 50 }).withMessage('Category must be 2 to 50 characters'),
  body('price').isFloat({ gt: 0, max: 99999999.99 }).withMessage('Price must be greater than 0'),
];

router.get('/', verifyToken, listMenu);
router.post('/', verifyToken, requireRole('staff'), ...fields, body('is_available').optional().isBoolean().withMessage('Availability must be true or false'), validate, createMenuItem);
router.patch('/:id', verifyToken, requireRole('staff'), itemId, ...fields, validate, updateMenuItem);
router.patch('/:id/availability', verifyToken, requireRole('staff'), itemId, body('is_available').isBoolean().withMessage('Availability must be true or false'), validate, setAvailability);

export default router;

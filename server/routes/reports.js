import { Router } from 'express';
import { query } from 'express-validator';
import { verifyToken } from '../middleware/verifyToken.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { pending, summary, topItems, wastage } from '../controllers/reports.js';

const router = Router();
const range = query('range').optional().isIn(['today', 'week', 'month']).withMessage('Range must be today, week or month');

router.use(verifyToken, requireRole('staff'));
router.get('/summary', range, validate, summary);
router.get('/top-items', range, validate, topItems);
router.get('/wastage', range, validate, wastage);
router.get('/pending', pending);

export default router;

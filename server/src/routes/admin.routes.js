import { Router } from 'express';
import { endUserSession, listActivity } from '../controllers/admin.controller.js';
import { requireAdmin } from '../middleware/require-admin.js';
import { requireAuth } from '../middleware/require-auth.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/activity', listActivity);
router.delete('/sessions/:id', endUserSession);

export default router;

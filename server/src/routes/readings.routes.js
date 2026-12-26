import { Router } from 'express';
import {
  addReading,
  editReading,
  getReadings,
  removeReading,
} from '../controllers/readings.controller.js';
import { requireAuth } from '../middleware/require-auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', getReadings);
router.post('/', addReading);
router.put('/:id', editReading);
router.delete('/:id', removeReading);

export default router;

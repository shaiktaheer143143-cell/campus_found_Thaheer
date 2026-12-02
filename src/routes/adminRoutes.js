import { Router } from 'express';
import {
  getAdminStats,
  getAllAdminClaims,
  getAllAdminItems,
  getAllUsers,
  updateAdminItemStatus,
} from '../controllers/adminController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', getAdminStats);
router.get('/items', getAllAdminItems);
router.get('/claims', getAllAdminClaims);
router.get('/users', getAllUsers);
router.patch('/items/:id/status', updateAdminItemStatus);

export default router;

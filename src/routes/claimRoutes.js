import { Router } from 'express';
import {
  createClaim,
  getClaimsByItem,
  getMyClaims,
  reviewClaim,
} from '../controllers/claimController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.post('/', createClaim);
router.get('/mine', getMyClaims);
router.get('/item/:itemId', getClaimsByItem);
router.patch('/:id/review', reviewClaim);

export default router;

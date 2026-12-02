import { Router } from 'express';
import {
  createItem,
  deleteItem,
  getItemById,
  getItemMetadata,
  getMyItems,
  listItems,
  updateItem,
} from '../controllers/itemController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

router.get('/meta', getItemMetadata);
router.get('/mine', requireAuth, getMyItems);
router.get('/', listItems);
router.get('/:id', optionalAuth, getItemById);
router.post('/', requireAuth, upload.single('image'), createItem);
router.put('/:id', requireAuth, upload.single('image'), updateItem);
router.patch('/:id', requireAuth, upload.single('image'), updateItem);
router.delete('/:id', requireAuth, deleteItem);

export default router;

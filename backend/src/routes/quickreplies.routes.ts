import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listQuickReplies, createQuickReply, updateQuickReply, deleteQuickReply } from '../controllers/quickreplies.controller';

const router = Router();
router.use(authenticate);

router.get('/', listQuickReplies);
router.post('/', createQuickReply);
router.put('/:id', updateQuickReply);
router.delete('/:id', deleteQuickReply);

export default router;

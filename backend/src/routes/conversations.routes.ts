import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listConversations, getConversation, getMessages, assignConversation, updateStatus } from '../controllers/conversations.controller';

const router = Router();
router.use(authenticate);

router.get('/', listConversations);
router.get('/:id', getConversation);
router.get('/:id/messages', getMessages);
router.patch('/:id/assign', assignConversation);
router.patch('/:id', updateStatus);

export default router;

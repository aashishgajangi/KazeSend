import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { sendMessage, getMessageStatus } from '../controllers/messages.controller';

const router = Router();
router.use(authenticate);

router.post('/send', sendMessage);
router.get('/:id', getMessageStatus);

export default router;

import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listLabels, createLabel, updateLabel, deleteLabel, addLabelToConversation, removeLabelFromConversation } from '../controllers/labels.controller';

const router = Router();
router.use(authenticate);

router.get('/', listLabels);
router.post('/', createLabel);
router.put('/:id', updateLabel);
router.delete('/:id', deleteLabel);

// Conversation label assignment
router.post('/conversations/:id', addLabelToConversation);
router.delete('/conversations/:id/:labelId', removeLabelFromConversation);

export default router;

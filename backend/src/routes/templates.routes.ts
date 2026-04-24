import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listTemplates, createTemplate, deleteTemplate, syncTemplates } from '../controllers/templates.controller';

const router = Router();
router.use(authenticate);

router.get('/', listTemplates);
router.post('/', createTemplate);
router.post('/sync', syncTemplates);
router.delete('/:id', deleteTemplate);

export default router;

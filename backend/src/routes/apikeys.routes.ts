import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { listApiKeys, createApiKey, revokeApiKey, deleteApiKey } from '../controllers/apikeys.controller';

const router = Router();

router.use(authenticate, requireRole('OWNER', 'ADMIN'));

router.get('/', listApiKeys);
router.post('/', createApiKey);
router.patch('/:id/revoke', revokeApiKey);
router.delete('/:id', deleteApiKey);

export default router;

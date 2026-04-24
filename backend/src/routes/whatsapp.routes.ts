import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listAccounts, createAccount, updateAccount, deleteAccount } from '../controllers/whatsapp.controller';

const router = Router();
router.use(authenticate);

router.get('/', listAccounts);
router.post('/', createAccount);
router.patch('/:id', updateAccount);
router.delete('/:id', deleteAccount);

export default router;

import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listContacts, getContact, createContact, updateContact, deleteContact, importContacts } from '../controllers/contacts.controller';

const router = Router();
router.use(authenticate);

router.get('/', listContacts);
router.post('/', createContact);
router.post('/import', importContacts);
router.get('/:id', getContact);
router.patch('/:id', updateContact);
router.delete('/:id', deleteContact);

export default router;

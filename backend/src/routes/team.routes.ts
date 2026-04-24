import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { listMembers, addMember, updateMemberRole, removeMember } from '../controllers/team.controller';

const router = Router();
router.use(authenticate);

router.get('/', requireRole('OWNER', 'ADMIN'), listMembers);
router.post('/', requireRole('OWNER', 'ADMIN'), addMember);
router.patch('/:id', requireRole('OWNER', 'ADMIN'), updateMemberRole);
router.delete('/:id', requireRole('OWNER', 'ADMIN'), removeMember);

export default router;

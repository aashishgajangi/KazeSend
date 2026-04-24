import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { listCampaigns, getCampaign, createCampaign, launchCampaign, pauseCampaign, deleteCampaign } from '../controllers/campaigns.controller';

const router = Router();
router.use(authenticate);

router.get('/', listCampaigns);
router.get('/:id', getCampaign);
router.post('/', requireRole('OWNER', 'ADMIN'), createCampaign);
router.post('/:id/launch', requireRole('OWNER', 'ADMIN'), launchCampaign);
router.post('/:id/pause', requireRole('OWNER', 'ADMIN'), pauseCampaign);
router.delete('/:id', requireRole('OWNER', 'ADMIN'), deleteCampaign);

export default router;

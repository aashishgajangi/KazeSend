import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth';
import { proxyMedia, uploadMediaFile } from '../controllers/media.controller';

const router = Router();
router.use(authenticate);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 },
});

router.post('/upload', upload.single('file'), uploadMediaFile);
router.get('/:mediaId', proxyMedia);

export default router;

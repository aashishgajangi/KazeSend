import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { env } from './config/env';

import authRoutes from './routes/auth.routes';
import contactsRoutes from './routes/contacts.routes';
import conversationsRoutes from './routes/conversations.routes';
import messagesRoutes from './routes/messages.routes';
import whatsappRoutes from './routes/whatsapp.routes';
import templatesRoutes from './routes/templates.routes';
import campaignsRoutes from './routes/campaigns.routes';
import mediaRoutes from './routes/media.routes';
import quickRepliesRoutes from './routes/quickreplies.routes';
import teamRoutes from './routes/team.routes';
import labelsRoutes from './routes/labels.routes';
import apiKeysRoutes from './routes/apikeys.routes';
import { getStats } from './controllers/stats.controller';
import { authenticate } from './middleware/auth';

const app = express();

// Trust Nginx reverse proxy so express-rate-limit sees real client IPs via X-Forwarded-For
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({
  origin: [env.FRONTEND_URL, 'http://localhost:4502'],
  credentials: true,
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 1000 });
app.use('/api', limiter);

app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactsRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/whatsapp-accounts', whatsappRoutes);
app.use('/api/templates', templatesRoutes);
app.use('/api/campaigns', campaignsRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/quick-replies', quickRepliesRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/labels', labelsRoutes);
app.use('/api/api-keys', apiKeysRoutes);
app.get('/api/stats', authenticate, getStats);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Error]', err.message);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

export default app;

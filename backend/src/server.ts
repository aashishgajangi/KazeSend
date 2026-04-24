import 'dotenv/config';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import app from './app';
import prisma from './config/prisma';
import redis from './config/redis';
import { env } from './config/env';
import { messageWorker } from './jobs/message.queue';
import { campaignWorker, campaignQueue } from './jobs/campaign.queue';

const server = http.createServer(app);

export const io = new SocketServer(server, {
  cors: {
    origin: [env.FRONTEND_URL, 'http://localhost:4502'],
    credentials: true,
  },
});

// Authenticate socket connections with JWT
io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined
    || (socket.handshake.headers.authorization?.replace('Bearer ', ''));
  if (!token) return next(new Error('Unauthorized'));
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { organizationId: string; userId: string };
    (socket as typeof socket & { orgId: string; userId: string }).orgId = payload.organizationId;
    (socket as typeof socket & { orgId: string; userId: string }).userId = payload.userId;
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const s = socket as typeof socket & { orgId: string };
  // Auto-join org room based on verified JWT — no client trust needed
  socket.join(`org:${s.orgId}`);

  socket.on('join-conversation', (conversationId: string) => {
    // Only join if conversationId is a valid non-empty string
    if (typeof conversationId === 'string' && conversationId.length > 0) {
      socket.join(`conv:${conversationId}`);
    }
  });
  socket.on('disconnect', () => {});
});

async function start() {
  try {
    await prisma.$connect();
    console.log('[DB] Connected to PostgreSQL');

    await redis.ping();
    console.log('[Redis] Ready');

    const redisSub = redis.duplicate();
    await redisSub.subscribe('kazesend:new-message', 'kazesend:message-status');
    redisSub.on('message', (channel, payload) => {
      try {
        const data = JSON.parse(payload);
        if (channel === 'kazesend:new-message') {
          const { conversationId, organizationId, direction } = data;
          io.to(`org:${organizationId}`).emit('new-message', { conversationId, direction });
          io.to(`conv:${conversationId}`).emit('new-message', { conversationId, direction });
        } else if (channel === 'kazesend:message-status') {
          const { messageId, status, conversationId, organizationId } = data;
          const room = `org:${organizationId}`;
          const sockets = io.sockets.adapter.rooms.get(room);
          console.log(`[Socket] message-status ${status} → room ${room} (${sockets?.size ?? 0} clients)`);
          io.to(room).emit('message-status', { messageId, status, conversationId });
        }
      } catch {}
    });

    // Campaign scheduler — runs every 60s, auto-launches scheduled campaigns
    // Uses atomic updateMany so concurrent API instances don't double-launch
    setInterval(async () => {
      try {
        const now = new Date();
        // Atomically claim due campaigns by setting RUNNING in the WHERE clause
        // Only campaigns still in DRAFT/SCHEDULED will match — prevents double-launch
        const due = await prisma.campaign.findMany({
          where: { status: { in: ['DRAFT', 'SCHEDULED'] }, scheduledAt: { lte: now } },
          select: { id: true, organizationId: true },
        });
        for (const c of due) {
          // Atomic conditional update — if another instance already claimed it, rowCount = 0
          const updated = await prisma.campaign.updateMany({
            where: { id: c.id, status: { in: ['DRAFT', 'SCHEDULED'] } },
            data: { status: 'RUNNING', startedAt: now },
          });
          if (updated.count === 0) continue; // already claimed by another instance
          await campaignQueue.add('launch-campaign', { campaignId: c.id, organizationId: c.organizationId });
          console.log(`[Scheduler] Auto-launched campaign ${c.id}`);
        }
      } catch (err) {
        console.error('[Scheduler] Error:', err);
      }
    }, 60_000);

    server.listen(env.PORT, () => {
      console.log(`[Server] KazeSend API running on port ${env.PORT}`);
      console.log(`[Workers] Message & Campaign workers active`);
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  await messageWorker.close();
  await campaignWorker.close();
  await prisma.$disconnect();
  redis.disconnect();
  process.exit(0);
});

start();

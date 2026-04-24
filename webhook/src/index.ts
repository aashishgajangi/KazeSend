import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import IORedis from 'ioredis';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const redis = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);
const app = express();
const PORT = process.env.WEBHOOK_PORT || 4503;
const META_APP_SECRET = process.env.META_APP_SECRET || '';
if (!META_APP_SECRET) console.warn('[Webhook] META_APP_SECRET not set — signature verification disabled. Set it in production!');

// Status order — transitions only move forward, never backward
const STATUS_ORDER: Record<string, number> = { QUEUED: 0, SENT: 1, DELIVERED: 2, READ: 3, FAILED: 4 };

// Capture raw body for HMAC verification before JSON parsing
app.use((req: Request, res: Response, next: NextFunction) => {
  let raw = Buffer.alloc(0);
  req.on('data', (chunk: Buffer) => { raw = Buffer.concat([raw, chunk]); });
  req.on('end', () => {
    (req as Request & { rawBody: Buffer }).rawBody = raw;
    try { req.body = raw.length ? JSON.parse(raw.toString()) : {}; }
    catch { req.body = {}; }
    next();
  });
});

function verifySignature(req: Request): boolean {
  if (!META_APP_SECRET) return true;
  const sig = req.headers['x-hub-signature-256'] as string | undefined;
  if (!sig) return false;
  const raw = (req as Request & { rawBody: Buffer }).rawBody;
  const expected = 'sha256=' + crypto.createHmac('sha256', META_APP_SECRET).update(raw).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Webhook verification (GET)
app.get('/webhook/whatsapp', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'] as string | undefined;
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token) {
    const account = await prisma.whatsAppAccount.findFirst({ where: { webhookVerifyToken: token } });
    if (!account) {
      console.warn(`[Webhook] Unknown verify token: ${token}`);
      return res.sendStatus(403);
    }
    console.log(`[Webhook] Verified for account: ${account.displayName}`);
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Webhook events (POST)
// Meta requires 200 within 20s — respond immediately, process async
app.post('/webhook/whatsapp', async (req, res) => {
  if (!verifySignature(req)) {
    console.warn('[Webhook] Invalid signature — request rejected');
    return res.sendStatus(403);
  }
  res.sendStatus(200);

  try {
    const body = req.body as Record<string, unknown>;
    if (body.object !== 'whatsapp_business_account') return;

    for (const entry of (body.entry as Record<string, unknown>[]) || []) {
      for (const change of (entry.changes as Record<string, unknown>[]) || []) {
        if (change.field !== 'messages') continue;
        const value = change.value as Record<string, unknown>;
        const phoneNumberId = (value.metadata as Record<string, string>)?.phone_number_id;
        if (!phoneNumberId) continue;

        const account = await prisma.whatsAppAccount.findUnique({ where: { phoneNumberId } });
        if (!account) { console.warn(`[Webhook] Unknown phoneNumberId: ${phoneNumberId}`); continue; }

        for (const msg of (value.messages as Record<string, unknown>[]) || []) {
          await handleIncomingMessage(account.id, account.organizationId, msg, (value.contacts as Record<string, unknown>[])?.[0]);
        }
        for (const status of (value.statuses as Record<string, unknown>[]) || []) {
          await handleStatusUpdate(status);
        }
      }
    }
  } catch (err) {
    console.error('[Webhook] Processing error:', err instanceof Error ? err.message : err);
  }
});

async function handleIncomingMessage(
  whatsappAccountId: string,
  organizationId: string,
  msg: Record<string, unknown>,
  contact: Record<string, unknown> | undefined
) {
  // Normalize phone: strip leading + so "918454915979" and "+918454915979" are the same contact
  const phone = normalizePhone(msg.from as string);
  const waMessageId = msg.id as string;
  const msgType = ((msg.type as string) || 'text').toUpperCase();

  // IDEMPOTENCY CHECK FIRST — before any DB writes
  const existing = await prisma.message.findUnique({ where: { waMessageId } });
  if (existing) {
    console.log(`[Webhook] Duplicate message ignored: ${waMessageId}`);
    return;
  }

  const contactName = (contact?.profile as Record<string, string>)?.name;

  // Upsert contact
  const dbContact = await prisma.contact.upsert({
    where: { organizationId_phone: { organizationId, phone } },
    create: { organizationId, phone, name: contactName },
    update: { ...(contactName && { name: contactName }) },
  });

  // Find or create conversation
  let conv = await prisma.conversation.findFirst({
    where: { organizationId, whatsappAccountId, contactId: dbContact.id },
  });

  if (!conv) {
    conv = await prisma.conversation.create({
      data: { organizationId, whatsappAccountId, contactId: dbContact.id, lastMessageAt: new Date(), unreadCount: 1 },
    });
  } else {
    await prisma.conversation.update({
      where: { id: conv.id },
      data: { lastMessageAt: new Date(), status: 'OPEN', unreadCount: { increment: 1 } },
    });
  }

  await prisma.message.create({
    data: {
      conversationId: conv.id,
      whatsappAccountId,
      waMessageId,
      direction: 'INBOUND',
      type: msgType as never,
      status: 'DELIVERED',
      content: extractContent(msg),
      deliveredAt: new Date(),
    },
  });

  console.log(`[Webhook] Inbound ${msgType} from ${phone} (conv: ${conv.id})`);
  await redis.publish('kazesend:new-message', JSON.stringify({ conversationId: conv.id, organizationId, direction: 'INBOUND' }));
}

function normalizePhone(phone: string): string {
  return phone.replace(/^\+/, '').replace(/^00/, '');
}

function extractContent(msg: Record<string, unknown>): object {
  const type = msg.type as string;
  if (type === 'text') return { body: (msg.text as Record<string, string>)?.body || '' };
  if (['image', 'video', 'audio', 'document', 'location'].includes(type)) return msg[type] as object || {};
  if (type === 'button') return { body: (msg.button as Record<string, string>)?.text || '' };
  if (type === 'interactive') return msg.interactive as object || {};
  return { raw: msg };
}

async function handleStatusUpdate(status: Record<string, unknown>) {
  const waMessageId = status.id as string;
  const statusStr = status.status as string;

  const updateData: Record<string, unknown> = {};
  if (statusStr === 'sent')      { updateData.status = 'SENT';      updateData.sentAt = new Date(); }
  else if (statusStr === 'delivered') { updateData.status = 'DELIVERED'; updateData.deliveredAt = new Date(); }
  else if (statusStr === 'read')      { updateData.status = 'READ';      updateData.readAt = new Date(); }
  else if (statusStr === 'failed') {
    updateData.status = 'FAILED';
    updateData.failedAt = new Date();
    updateData.errorMessage = JSON.stringify(status.errors || 'Failed');
  }

  if (!Object.keys(updateData).length) return;

  // Get current message to enforce forward-only status transitions
  const current = await prisma.message.findUnique({
    where: { waMessageId },
    select: { id: true, status: true, conversationId: true, conversation: { select: { organizationId: true } } },
  });
  if (!current) {
    console.warn(`[Webhook] Status update for unknown waMessageId: ${waMessageId} (${statusStr})`);
    return;
  }

  const newStatus = updateData.status as string;
  const currentOrder = STATUS_ORDER[current.status] ?? 0;
  const newOrder = STATUS_ORDER[newStatus] ?? 0;

  if (newOrder <= currentOrder && newStatus !== 'FAILED') {
    console.log(`[Webhook] Skipping backwards transition ${current.status} → ${newStatus} for ${waMessageId}`);
    return;
  }

  await prisma.message.update({ where: { id: current.id }, data: updateData as never });

  // Notify frontend of status change in real time
  const subCount = await redis.publish('kazesend:message-status', JSON.stringify({
    messageId: current.id,
    status: newStatus,
    conversationId: current.conversationId,
    organizationId: current.conversation.organizationId,
  }));
  console.log(`[Webhook] Status ${current.status} → ${newStatus} for ${current.id} → ${subCount} subscribers`);

  // Update campaign recipient status and counts
  if (statusStr === 'delivered' || statusStr === 'read' || statusStr === 'failed') {
    const recipient = await prisma.campaignRecipient.findFirst({ where: { messageId: current.id } });
    if (recipient) {
      if (statusStr === 'delivered') {
        await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'DELIVERED' } });
        await prisma.campaign.update({ where: { id: recipient.campaignId }, data: { deliveredCount: { increment: 1 } } });
      } else if (statusStr === 'read') {
        // WhatsApp sometimes sends READ before DELIVERED — count as delivered if not already counted
        const wasDelivered = recipient.status === 'DELIVERED' || recipient.status === 'READ';
        await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'READ' } });
        if (!wasDelivered) {
          await prisma.campaign.update({ where: { id: recipient.campaignId }, data: { deliveredCount: { increment: 1 } } });
        }
      } else {
        await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'FAILED' } });
        await prisma.campaign.update({ where: { id: recipient.campaignId }, data: { failedCount: { increment: 1 } } });
      }
    }
  }
}

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => console.log(`[Webhook] Running on port ${PORT}`));

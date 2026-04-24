import { Queue, Worker } from 'bullmq';
import redis from '../config/redis';
import prisma from '../config/prisma';
import { sendTextMessage, sendTemplateMessage, sendMediaMessage } from '../services/whatsapp.service';

const JOB_OPTIONS = {
  attempts: 4,
  backoff: { type: 'exponential' as const, delay: 5000 }, // 5s, 10s, 20s, 40s
  removeOnComplete: { count: 500 },
  removeOnFail: { count: 500 },
};

export const messageQueue = new Queue('messages', {
  connection: redis,
  defaultJobOptions: JOB_OPTIONS,
});

export const messageWorker = new Worker(
  'messages',
  async (job) => {
    const { messageId, phoneNumberId, accessToken, to, type, content } = job.data;

    try {
      let result: { messages?: { id: string }[] };

      if (type === 'TEXT') {
        result = await sendTextMessage({ phoneNumberId, accessToken, to, body: content.body }) as typeof result;
      } else if (type === 'TEMPLATE') {
        result = await sendTemplateMessage({
          phoneNumberId, accessToken, to,
          templateName: content.name,
          language: content.language || 'en_US',
          components: content.components,
        }) as typeof result;
      } else if (['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT'].includes(type)) {
        result = await sendMediaMessage({
          phoneNumberId, accessToken, to,
          type: type.toLowerCase() as 'image' | 'video' | 'audio' | 'document',
          mediaId: content.id,
          mediaUrl: content.link,
          caption: content.caption,
          filename: content.filename,
        }) as typeof result;
      } else {
        throw new Error(`Unsupported message type: ${type}`);
      }

      const waMessageId = result?.messages?.[0]?.id;
      if (!waMessageId) throw new Error('WhatsApp API returned no message ID');

      const updatedMsg = await prisma.message.update({
        where: { id: messageId },
        data: { status: 'SENT', waMessageId, sentAt: new Date() },
        include: { conversation: { select: { id: true, organizationId: true } } },
      });

      // Notify frontend of SENT status in real time
      const pubPayload = JSON.stringify({
        messageId,
        status: 'SENT',
        conversationId: updatedMsg.conversation.id,
        organizationId: updatedMsg.conversation.organizationId,
      });
      const subCount = await redis.publish('kazesend:message-status', pubPayload);
      console.log(`[Queue] Published SENT for ${messageId} → ${subCount} subscribers`);

      // Update campaign recipient status
      const recipient = await prisma.campaignRecipient.findFirst({ where: { messageId } });
      if (recipient) {
        await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'SENT' } });
      }
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : 'Unknown error';
      const isLastAttempt = job.attemptsMade >= (job.opts.attempts ?? 1) - 1;

      if (isLastAttempt) {
        // Final failure — mark message as FAILED
        await prisma.message.update({
          where: { id: messageId },
          data: { status: 'FAILED', failedAt: new Date(), errorMessage: errMessage },
        });
        const recipient = await prisma.campaignRecipient.findFirst({ where: { messageId } });
        if (recipient) {
          await prisma.campaignRecipient.update({ where: { id: recipient.id }, data: { status: 'FAILED' } });
          await prisma.campaign.update({
            where: { id: recipient.campaignId },
            data: { failedCount: { increment: 1 } },
          });
        }
        console.error(`[Queue] Message ${messageId} permanently failed after ${job.attemptsMade + 1} attempts: ${errMessage}`);
      } else {
        console.warn(`[Queue] Message ${messageId} attempt ${job.attemptsMade + 1} failed, will retry: ${errMessage}`);
      }
      throw err; // BullMQ uses this to trigger retry
    }
  },
  {
    connection: redis,
    concurrency: 10,
    limiter: { max: 80, duration: 1000 },
  }
);

messageWorker.on('failed', (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    console.error(`[Queue] Message job ${job.id} dead-lettered after all retries:`, err.message);
  }
});

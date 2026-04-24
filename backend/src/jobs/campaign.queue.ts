import { Queue, Worker } from 'bullmq';
import redis from '../config/redis';
import prisma from '../config/prisma';
import { messageQueue } from './message.queue';

export const campaignQueue = new Queue('campaigns', { connection: redis });

export const campaignWorker = new Worker(
  'campaigns',
  async (job) => {
    const { campaignId, organizationId } = job.data;

    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, organizationId },
    });
    if (!campaign || campaign.status !== 'RUNNING') return;

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: { whatsappAccounts: { where: { isActive: true }, take: 1 } },
    });
    if (!org?.whatsappAccounts[0]) {
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: 'FAILED' },
      });
      return;
    }

    const account = org.whatsappAccounts[0];
    const template = campaign.templateId
      ? await prisma.messageTemplate.findUnique({ where: { id: campaign.templateId } })
      : null;

    const recipients = await prisma.campaignRecipient.findMany({
      where: { campaignId, status: 'QUEUED' },
    });

    for (const recipient of recipients) {
      const fresh = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { status: true } });
      if (fresh?.status === 'PAUSED') break;

      const variables = (recipient.variables as Record<string, string>) || {};
      const type = template ? 'TEMPLATE' : 'TEXT';

      let content: object;
      if (template) {
        const bodyComponent = (template.components as Array<{ type: string; text?: string }>)
          .find((c) => c.type === 'BODY');
        const varMatches = bodyComponent?.text?.match(/\{\{(\d+)\}\}/g) || [];
        const requiredCount = varMatches.length
          ? Math.max(...varMatches.map(m => parseInt(m.replace(/\D/g, ''))))
          : 0;

        // Resolve variables: explicit > contact name fallback for {{1}} > fail
        const resolvedVars: Record<string, string> = {};
        for (let i = 1; i <= requiredCount; i++) {
          const val = variables[String(i)] || variables[`{{${i}}}`] || '';
          if (val.trim()) {
            resolvedVars[String(i)] = val.trim();
          } else if (i === 1 && recipient.name?.trim()) {
            // Auto-use contact name for {{1}} if not explicitly set
            resolvedVars[String(i)] = recipient.name.trim();
          }
        }

        // Validate all required variables are resolved
        if (requiredCount > 0) {
          const missing: number[] = [];
          for (let i = 1; i <= requiredCount; i++) {
            if (!resolvedVars[String(i)]) missing.push(i);
          }
          if (missing.length > 0) {
            await prisma.campaignRecipient.update({
              where: { id: recipient.id },
              data: { status: 'FAILED' },
            });
            await prisma.campaign.update({
              where: { id: campaignId },
              data: { failedCount: { increment: 1 } },
            });
            continue;
          }
        }

        const bodyParams = varMatches.length > 0
          ? Array.from({ length: requiredCount }, (_, i) => ({
              type: 'text',
              text: resolvedVars[String(i + 1)] || '',
            }))
          : [];
        content = {
          name: template.name,
          language: template.language,
          components: bodyParams.length
            ? [{ type: 'body', parameters: bodyParams }]
            : [],
        };
      } else {
        const body = campaign.description
          ? campaign.description.replace(/\{\{(\w+)\}\}/g, (_, k) => variables[k] || '')
          : `Hello ${recipient.name || ''}`;
        content = { body };
      }

      let conv = await prisma.conversation.findFirst({
        where: {
          organizationId,
          whatsappAccountId: account.id,
          contact: { phone: recipient.phone },
        },
      });

      if (!conv) {
        let contact = await prisma.contact.findUnique({
          where: { organizationId_phone: { organizationId, phone: recipient.phone } },
        });
        if (!contact) {
          contact = await prisma.contact.create({
            data: { organizationId, phone: recipient.phone, name: recipient.name },
          });
        }
        conv = await prisma.conversation.create({
          data: {
            organizationId,
            whatsappAccountId: account.id,
            contactId: contact.id,
            lastMessageAt: new Date(),
          },
        });
      }

      const message = await prisma.message.create({
        data: {
          conversationId: conv.id,
          whatsappAccountId: account.id,
          direction: 'OUTBOUND',
          type,
          status: 'QUEUED',
          content,
        },
      });

      await messageQueue.add('send-message', {
        messageId: message.id,
        phoneNumberId: account.phoneNumberId,
        accessToken: account.accessToken,
        to: recipient.phone,
        type,
        content,
      });

      await prisma.campaignRecipient.update({
        where: { id: recipient.id },
        data: { status: 'QUEUED', messageId: message.id },
      });

      await prisma.campaign.update({
        where: { id: campaignId },
        data: { sentCount: { increment: 1 } },
      });
    }

    const finalState = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { status: true } });
    if (finalState?.status !== 'PAUSED') {
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    }
  },
  { connection: redis, concurrency: 2 }
);

import { Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';
import { campaignQueue } from '../jobs/campaign.queue';

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  templateId: z.string().uuid().optional(),
  scheduledAt: z.string().datetime().optional(),
  recipients: z.array(z.object({
    phone: z.string().min(7),
    name: z.string().optional(),
    variables: z.record(z.string(), z.string()).optional(),
  })).min(1),
});

function zodMsg(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}

export async function listCampaigns(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const campaigns = await prisma.campaign.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { recipients: true } } },
  });
  return success(res, campaigns);
}

export async function getCampaign(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const campaign = await prisma.campaign.findFirst({
    where: { id, organizationId },
    include: {
      recipients: { take: 200, orderBy: { createdAt: 'desc' } },
      _count: { select: { recipients: true } },
    },
  });
  if (!campaign) return notFound(res);

  const messageIds = campaign.recipients.map(r => r.messageId).filter(Boolean) as string[];
  const messages = messageIds.length
    ? await prisma.message.findMany({
        where: { id: { in: messageIds } },
        select: { id: true, status: true, errorMessage: true },
      })
    : [];
  const msgMap = Object.fromEntries(messages.map(m => [m.id, m]));
  const recipientsWithStatus = campaign.recipients.map(r => ({
    ...r,
    message: r.messageId ? msgMap[r.messageId] : null,
  }));

  return success(res, { ...campaign, recipients: recipientsWithStatus });
}

export async function createCampaign(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const { recipients, ...campaignData } = parsed.data;

  const scheduledDate = campaignData.scheduledAt ? new Date(campaignData.scheduledAt) : null;
  const isScheduled = scheduledDate && scheduledDate > new Date();

  const campaign = await prisma.campaign.create({
    data: {
      ...campaignData,
      organizationId,
      totalCount: recipients.length,
      status: isScheduled ? 'SCHEDULED' : 'DRAFT',
      scheduledAt: scheduledDate,
      recipients: {
        createMany: {
          data: recipients.map((r) => ({
            phone: r.phone,
            name: r.name,
            variables: (r.variables ?? {}) as Prisma.InputJsonValue,
          })),
        },
      },
    },
    include: { _count: { select: { recipients: true } } },
  });

  return created(res, campaign);
}

export async function launchCampaign(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const campaign = await prisma.campaign.findFirst({ where: { id, organizationId } });
  if (!campaign) return notFound(res);
  if (!['DRAFT', 'SCHEDULED', 'PAUSED'].includes(campaign.status)) {
    return error(res, `Cannot launch campaign in ${campaign.status} status`);
  }

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: { status: 'RUNNING', startedAt: new Date() },
  });

  await campaignQueue.add('launch-campaign', { campaignId: campaign.id, organizationId });
  return success(res, { campaignId: campaign.id }, 'Campaign launched');
}

export async function deleteCampaign(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const campaign = await prisma.campaign.findFirst({ where: { id, organizationId } });
  if (!campaign) return notFound(res);
  if (campaign.status === 'RUNNING') return error(res, 'Cannot delete a running campaign');
  await prisma.campaign.delete({ where: { id } });
  return success(res, null, 'Campaign deleted');
}

export async function pauseCampaign(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const campaign = await prisma.campaign.findFirst({
    where: { id, organizationId, status: 'RUNNING' },
  });
  if (!campaign) return notFound(res, 'Running campaign not found');

  await prisma.campaign.update({ where: { id: campaign.id }, data: { status: 'PAUSED' } });
  return success(res, null, 'Campaign paused');
}

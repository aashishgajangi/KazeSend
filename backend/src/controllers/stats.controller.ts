import { Response } from 'express';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success } from '../utils/response';

export async function getStats(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const [conversations, contacts, campaigns, messagesSent] = await Promise.all([
    prisma.conversation.count({ where: { organizationId } }),
    prisma.contact.count({ where: { organizationId } }),
    prisma.campaign.count({ where: { organizationId } }),
    prisma.message.count({
      where: { whatsappAccount: { organizationId }, direction: 'OUTBOUND', status: { not: 'FAILED' } },
    }),
  ]);
  return success(res, { conversations, contacts, campaigns, messagesSent });
}

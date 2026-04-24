import { Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, notFound, error } from '../utils/response';

export async function listConversations(req: AuthRequest, res: Response) {
  const { organizationId, userId, role } = req.user!;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const status = req.query.status as string | undefined;
  const search = req.query.search as string | undefined;
  const labelId = req.query.labelId as string | undefined;
  // inbox: 'mine' | 'unassigned' | 'all'
  const inbox = (req.query.inbox as string) || (role === 'AGENT' ? 'mine' : 'all');

  const isAgent = role === 'AGENT';

  const where: Prisma.ConversationWhereInput = { organizationId };

  if (inbox === 'mine') {
    where.assignedAgentId = userId;
  } else if (inbox === 'unassigned') {
    where.assignedAgentId = null;
  } else if (inbox === 'all' && isAgent) {
    // Agents requesting 'all' can still only see their own + unassigned
    where.OR = [{ assignedAgentId: userId }, { assignedAgentId: null }];
  }
  // OWNER/ADMIN requesting 'all' — no filter, see everything

  if (status) where.status = status as Prisma.ConversationWhereInput['status'];
  if (labelId) where.labels = { some: { labelId } };
  if (search) {
    where.contact = {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ],
    };
  }

  const [conversations, total] = await Promise.all([
    prisma.conversation.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { lastMessageAt: 'desc' },
      include: {
        contact: true,
        whatsappAccount: { select: { displayName: true, phoneNumber: true } },
        assignedAgent: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        labels: { include: { label: true } },
      },
    }),
    prisma.conversation.count({ where }),
  ]);

  return success(res, { conversations, total, page, limit });
}

export async function getConversation(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const conv = await prisma.conversation.findFirst({
    where: { id, organizationId },
    include: {
      contact: true,
      whatsappAccount: true,
      assignedAgent: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  });
  if (!conv) return notFound(res);
  return success(res, conv);
}

export async function getMessages(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;

  const conv = await prisma.conversation.findFirst({ where: { id, organizationId } });
  if (!conv) return notFound(res);

  await prisma.conversation.update({ where: { id: conv.id }, data: { unreadCount: 0 } });

  const [messages, total] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId: conv.id },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { sentBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
    }),
    prisma.message.count({ where: { conversationId: conv.id } }),
  ]);

  return success(res, { messages: messages.reverse(), total, page, limit });
}

export async function assignConversation(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const { agentId } = req.body;

  const conv = await prisma.conversation.findFirst({ where: { id, organizationId } });
  if (!conv) return notFound(res);

  const updated = await prisma.conversation.update({
    where: { id: conv.id },
    data: { assignedAgentId: agentId || null },
  });
  return success(res, updated);
}

export async function updateStatus(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const { status } = req.body;

  const validStatuses = ['OPEN', 'RESOLVED', 'PENDING'];
  if (!validStatuses.includes(status)) return error(res, 'Invalid status');

  const conv = await prisma.conversation.findFirst({ where: { id, organizationId } });
  if (!conv) return notFound(res);

  const updated = await prisma.conversation.update({
    where: { id: conv.id },
    data: { status },
  });
  return success(res, updated);
}

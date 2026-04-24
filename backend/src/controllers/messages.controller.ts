import { Response } from 'express';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, error, notFound } from '../utils/response';
import { messageQueue } from '../jobs/message.queue';

export async function sendMessage(req: AuthRequest, res: Response) {
  const { organizationId, userId } = req.user!;
  const { conversationId, type, content } = req.body as {
    conversationId: string;
    type: string;
    content: Record<string, unknown>;
  };

  if (!conversationId || !type || !content) {
    return error(res, 'conversationId, type, and content are required');
  }

  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, organizationId },
    include: { whatsappAccount: true, contact: true },
  });
  if (!conv) return notFound(res, 'Conversation not found');
  if (!conv.whatsappAccount.isActive) return error(res, 'WhatsApp account is inactive');

  const message = await prisma.message.create({
    data: {
      conversationId: conv.id,
      whatsappAccountId: conv.whatsappAccountId,
      direction: 'OUTBOUND',
      type: type as never,
      status: 'QUEUED',
      content: content as never,
      sentById: userId,
    },
  });

  await messageQueue.add('send-message', {
    messageId: message.id,
    phoneNumberId: conv.whatsappAccount.phoneNumberId,
    accessToken: conv.whatsappAccount.accessToken,
    to: conv.contact.phone,
    type,
    content,
  });

  await prisma.conversation.update({
    where: { id: conv.id },
    data: { lastMessageAt: new Date() },
  });

  return success(res, message, 'Message queued');
}

export async function getMessageStatus(req: AuthRequest, res: Response) {
  const id = req.params.id as string;
  const { organizationId } = req.user!;
  const message = await prisma.message.findFirst({
    where: { id, conversation: { organizationId } },
  });
  if (!message) return notFound(res);
  return success(res, message);
}

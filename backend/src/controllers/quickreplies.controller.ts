import { Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';

const schema = z.object({
  title: z.string().min(1).max(100),
  body: z.string().min(1),
});

export async function listQuickReplies(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const replies = await prisma.quickReply.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
  });
  return success(res, replies);
}

export async function createQuickReply(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const reply = await prisma.quickReply.create({
    data: { organizationId, title: parsed.data.title, body: parsed.data.body },
  });
  return created(res, reply);
}

export async function updateQuickReply(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const existing = await prisma.quickReply.findFirst({ where: { id, organizationId } });
  if (!existing) return notFound(res);

  const reply = await prisma.quickReply.update({
    where: { id },
    data: { title: parsed.data.title, body: parsed.data.body },
  });
  return success(res, reply);
}

export async function deleteQuickReply(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const existing = await prisma.quickReply.findFirst({ where: { id, organizationId } });
  if (!existing) return notFound(res);
  await prisma.quickReply.delete({ where: { id } });
  return success(res, null, 'Deleted');
}

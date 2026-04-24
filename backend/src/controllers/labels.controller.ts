import { Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';

const PRESET_COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#6366f1','#ec4899','#8b5cf6'];

const labelSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color').optional(),
});

export async function listLabels(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const labels = await prisma.label.findMany({
    where: { organizationId },
    include: { _count: { select: { conversationLabels: true } } },
    orderBy: { name: 'asc' },
  });
  return success(res, labels);
}

export async function createLabel(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = labelSchema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const color = parsed.data.color || PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)];
  try {
    const label = await prisma.label.create({
      data: { organizationId, name: parsed.data.name, color },
    });
    return created(res, label);
  } catch {
    return error(res, 'A label with this name already exists', 409);
  }
}

export async function updateLabel(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const parsed = labelSchema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const existing = await prisma.label.findFirst({ where: { id, organizationId } });
  if (!existing) return notFound(res);

  const label = await prisma.label.update({
    where: { id },
    data: { name: parsed.data.name, ...(parsed.data.color && { color: parsed.data.color }) },
  });
  return success(res, label);
}

export async function deleteLabel(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const existing = await prisma.label.findFirst({ where: { id, organizationId } });
  if (!existing) return notFound(res);
  await prisma.label.delete({ where: { id } });
  return success(res, null, 'Label deleted');
}

export async function addLabelToConversation(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const convId = req.params.id as string;
  const { labelId } = req.body as { labelId: string };

  const [conv, label] = await Promise.all([
    prisma.conversation.findFirst({ where: { id: convId, organizationId } }),
    prisma.label.findFirst({ where: { id: labelId, organizationId } }),
  ]);
  if (!conv) return notFound(res, 'Conversation not found');
  if (!label) return notFound(res, 'Label not found');

  await prisma.conversationLabel.upsert({
    where: { conversationId_labelId: { conversationId: convId, labelId } },
    create: { conversationId: convId, labelId },
    update: {},
  });
  return success(res, null, 'Label added');
}

export async function removeLabelFromConversation(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const convId = req.params.id as string;
  const labelId = req.params.labelId as string;

  const conv = await prisma.conversation.findFirst({ where: { id: convId, organizationId } });
  if (!conv) return notFound(res, 'Conversation not found');

  await prisma.conversationLabel.deleteMany({
    where: { conversationId: convId, labelId },
  });
  return success(res, null, 'Label removed');
}

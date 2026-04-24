import { Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';
import { v4 as uuidv4 } from 'uuid';

const createAccountSchema = z.object({
  phoneNumberId: z.string().min(1),
  wabaId: z.string().min(1),
  displayName: z.string().min(1),
  phoneNumber: z.string().min(7),
  accessToken: z.string().min(1),
});

function zodMsg(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}

export async function listAccounts(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const accounts = await prisma.whatsAppAccount.findMany({
    where: { organizationId },
    select: {
      id: true, phoneNumberId: true, wabaId: true, displayName: true,
      phoneNumber: true, isActive: true, webhookVerifyToken: true, createdAt: true,
    },
  });
  return success(res, accounts);
}

export async function createAccount(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = createAccountSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const existing = await prisma.whatsAppAccount.findUnique({
    where: { phoneNumberId: parsed.data.phoneNumberId },
  });
  if (existing) return error(res, 'This phone number ID is already registered');

  const account = await prisma.whatsAppAccount.create({
    data: { ...parsed.data, organizationId, webhookVerifyToken: uuidv4() },
  });

  return created(res, {
    id: account.id,
    phoneNumberId: account.phoneNumberId,
    wabaId: account.wabaId,
    displayName: account.displayName,
    phoneNumber: account.phoneNumber,
    webhookVerifyToken: account.webhookVerifyToken,
    isActive: account.isActive,
  }, 'WhatsApp account connected');
}

export async function updateAccount(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const account = await prisma.whatsAppAccount.findFirst({ where: { id, organizationId } });
  if (!account) return notFound(res);

  const updated = await prisma.whatsAppAccount.update({
    where: { id },
    data: {
      ...(req.body.displayName !== undefined && { displayName: req.body.displayName as string }),
      ...(req.body.accessToken !== undefined && { accessToken: req.body.accessToken as string }),
      ...(req.body.isActive !== undefined && { isActive: req.body.isActive as boolean }),
    },
  });
  return success(res, updated);
}

export async function deleteAccount(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const account = await prisma.whatsAppAccount.findFirst({ where: { id, organizationId } });
  if (!account) return notFound(res);
  await prisma.whatsAppAccount.delete({ where: { id } });
  return success(res, null, 'Account disconnected');
}

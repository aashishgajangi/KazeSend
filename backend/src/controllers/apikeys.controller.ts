import { Response } from 'express';
import crypto from 'crypto';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, notFound, forbidden } from '../utils/response';

export async function listApiKeys(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const keys = await prisma.apiKey.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, key: true, isActive: true, lastUsedAt: true, createdAt: true },
  });
  return success(res, keys);
}

export async function createApiKey(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const { name } = req.body as { name?: string };
  if (!name?.trim()) return success(res, null, 'Name is required');

  const key = 'ks_live_' + crypto.randomBytes(24).toString('hex');
  const apiKey = await prisma.apiKey.create({
    data: { organizationId, name: name.trim(), key },
    select: { id: true, name: true, key: true, isActive: true, createdAt: true },
  });
  return created(res, apiKey, 'API key created — copy it now, it will not be shown again');
}

export async function revokeApiKey(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;

  const key = await prisma.apiKey.findUnique({ where: { id } });
  if (!key) return notFound(res);
  if (key.organizationId !== organizationId) return forbidden(res);

  await prisma.apiKey.update({ where: { id }, data: { isActive: false } });
  return success(res, null, 'API key revoked');
}

export async function deleteApiKey(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;

  const key = await prisma.apiKey.findUnique({ where: { id } });
  if (!key) return notFound(res);
  if (key.organizationId !== organizationId) return forbidden(res);

  await prisma.apiKey.delete({ where: { id } });
  return success(res, null, 'API key deleted');
}

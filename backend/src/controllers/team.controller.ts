import { Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';

const addMemberSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['ADMIN', 'AGENT']).default('AGENT'),
});

const updateRoleSchema = z.object({
  role: z.enum(['ADMIN', 'AGENT']),
});

export async function listMembers(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const members = await prisma.userOrganization.findMany({
    where: { organizationId },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true, lastLoginAt: true, isActive: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return success(res, members);
}

export async function addMember(req: AuthRequest, res: Response) {
  const { organizationId, role: callerRole } = req.user!;
  if (callerRole !== 'OWNER' && callerRole !== 'ADMIN') {
    return error(res, 'Only owners and admins can add members', 403);
  }

  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  let userId: string;

  if (existing) {
    const alreadyMember = await prisma.userOrganization.findUnique({
      where: { userId_organizationId: { userId: existing.id, organizationId } },
    });
    if (alreadyMember) return error(res, 'User is already a member of this organization', 409);
    userId = existing.id;
  } else {
    const hashed = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        password: hashed,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
      },
    });
    userId = user.id;
  }

  const membership = await prisma.userOrganization.create({
    data: { userId, organizationId, role: parsed.data.role },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });
  return created(res, membership);
}

export async function updateMemberRole(req: AuthRequest, res: Response) {
  const { organizationId, role: callerRole } = req.user!;
  if (callerRole !== 'OWNER' && callerRole !== 'ADMIN') {
    return error(res, 'Only owners and admins can change roles', 403);
  }

  const memberId = req.params.id as string;
  const parsed = updateRoleSchema.safeParse(req.body);
  if (!parsed.success) return error(res, parsed.error.issues.map(i => i.message).join(', '), 422);

  const membership = await prisma.userOrganization.findFirst({
    where: { id: memberId, organizationId },
  });
  if (!membership) return notFound(res);
  if (membership.role === 'OWNER') return error(res, 'Cannot change owner role');

  const updated = await prisma.userOrganization.update({
    where: { id: memberId },
    data: { role: parsed.data.role },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });
  return success(res, updated);
}

export async function removeMember(req: AuthRequest, res: Response) {
  const { organizationId, role: callerRole, userId: callerId } = req.user!;
  if (callerRole !== 'OWNER' && callerRole !== 'ADMIN') {
    return error(res, 'Only owners and admins can remove members', 403);
  }

  const memberId = req.params.id as string;
  const membership = await prisma.userOrganization.findFirst({
    where: { id: memberId, organizationId },
  });
  if (!membership) return notFound(res);
  if (membership.role === 'OWNER') return error(res, 'Cannot remove the owner');
  if (membership.userId === callerId) return error(res, 'Cannot remove yourself');

  await prisma.userOrganization.delete({ where: { id: memberId } });
  return success(res, null, 'Member removed');
}

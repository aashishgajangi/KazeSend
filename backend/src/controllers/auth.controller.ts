import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import prisma from '../config/prisma';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken, buildAuthPayload } from '../services/jwt.service';
import { success, created, error, unauthorized } from '../utils/response';
import { AuthRequest } from '../types';
import { sendPasswordResetEmail } from '../services/email.service';
import { env } from '../config/env';

const registerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  organizationName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function zodMsg(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const { firstName, lastName, email, password, organizationName } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return error(res, 'Email already registered');

  const hashed = await bcrypt.hash(password, 12);
  const slug = organizationName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-' + Date.now();

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      email,
      password: hashed,
      organizations: {
        create: {
          role: 'OWNER',
          organization: {
            create: { name: organizationName, slug, email },
          },
        },
      },
    },
    include: {
      organizations: { include: { organization: true } },
    },
  });

  const org = user.organizations[0];
  const payload = buildAuthPayload(user.id, user.email, org.organizationId, org.role);
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  return created(res, {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
    organization: { id: org.organizationId, name: org.organization.name, slug: org.organization.slug, role: org.role },
  }, 'Registration successful');
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      organizations: {
        include: { organization: true },
        orderBy: { createdAt: 'asc' },
        take: 1,
      },
    },
  });

  if (!user || !user.isActive) return unauthorized(res, 'Invalid credentials');

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return unauthorized(res, 'Invalid credentials');

  const org = user.organizations[0];
  if (!org) return error(res, 'No organization found');

  const payload = buildAuthPayload(user.id, user.email, org.organizationId, org.role);
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return success(res, {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
    organization: { id: org.organizationId, name: org.organization.name, slug: org.organization.slug, role: org.role },
  });
}

export async function refreshTokenHandler(req: Request, res: Response) {
  const { refreshToken } = req.body;
  if (!refreshToken) return error(res, 'Refresh token required');

  const stored = await prisma.refreshToken.findUnique({ where: { token: refreshToken } });
  if (!stored || stored.expiresAt < new Date()) return unauthorized(res, 'Invalid or expired refresh token');

  try {
    const { userId } = verifyRefreshToken(refreshToken);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        organizations: { include: { organization: true }, orderBy: { createdAt: 'asc' }, take: 1 },
      },
    });

    if (!user || !user.isActive) return unauthorized(res, 'User not found');

    const org = user.organizations[0];
    const payload = buildAuthPayload(user.id, user.email, org.organizationId, org.role);
    const newAccessToken = generateAccessToken(payload);
    const newRefreshToken = generateRefreshToken(user.id);

    await prisma.refreshToken.delete({ where: { token: refreshToken } });
    await prisma.refreshToken.create({
      data: { token: newRefreshToken, userId: user.id, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });

    return success(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch {
    return unauthorized(res, 'Invalid refresh token');
  }
}

export async function logout(req: Request, res: Response) {
  const { refreshToken } = req.body;
  if (refreshToken) await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
  return success(res, null, 'Logged out');
}

export async function me(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true, email: true, firstName: true, lastName: true,
      avatarUrl: true, lastLoginAt: true,
      organizations: { include: { organization: true } },
    },
  });
  return success(res, user);
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as { email?: string };
  if (!email) return error(res, 'Email is required');

  // Always return success to prevent email enumeration
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return success(res, null, 'If that email exists, a reset link has been sent');

  // Invalidate any existing tokens for this user
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const token = crypto.randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    },
  });

  const resetUrl = `${env.APP_URL}/reset-password?token=${token}`;
  try {
    await sendPasswordResetEmail(email, resetUrl);
  } catch (err) {
    console.error('[Auth] Failed to send reset email:', err);
    return error(res, 'Failed to send reset email. Please try again later.', 500);
  }

  return success(res, null, 'If that email exists, a reset link has been sent');
}

export async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body as { token?: string; password?: string };
  if (!token || !password) return error(res, 'Token and password are required');
  if (password.length < 8) return error(res, 'Password must be at least 8 characters');

  const resetToken = await prisma.passwordResetToken.findUnique({ where: { token } });
  if (!resetToken || resetToken.expiresAt < new Date()) {
    return error(res, 'Invalid or expired reset token', 400);
  }

  const hashed = await bcrypt.hash(password, 12);
  await prisma.user.update({ where: { id: resetToken.userId }, data: { password: hashed } });
  await prisma.passwordResetToken.delete({ where: { token } });
  // Invalidate all refresh tokens so other sessions are logged out
  await prisma.refreshToken.deleteMany({ where: { userId: resetToken.userId } });

  return success(res, null, 'Password reset successfully');
}

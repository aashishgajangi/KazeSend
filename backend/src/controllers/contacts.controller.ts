import { Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';

const createSchema = z.object({
  phone: z.string().min(7),
  name: z.string().optional(),
  email: z.string().email().optional(),
  tags: z.array(z.string()).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const updateSchema = createSchema.partial();

function zodMsg(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}

function normalizePhone(phone: string): string {
  return phone.trim().replace(/^\+/, '').replace(/^00/, '').replace(/\s/g, '');
}

export async function listContacts(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const search = req.query.search as string | undefined;

  const where: Prisma.ContactWhereInput = { organizationId };
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [contacts, total] = await Promise.all([
    prisma.contact.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.contact.count({ where }),
  ]);

  return success(res, { contacts, total, page, limit });
}

export async function getContact(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const contact = await prisma.contact.findFirst({
    where: { id, organizationId },
    include: { conversations: { orderBy: { lastMessageAt: 'desc' }, take: 5 } },
  });
  if (!contact) return notFound(res);
  return success(res, contact);
}

export async function createContact(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const phone = normalizePhone(parsed.data.phone);
  const existing = await prisma.contact.findUnique({
    where: { organizationId_phone: { organizationId, phone } },
  });
  if (existing) return error(res, 'Contact with this phone already exists');

  const contact = await prisma.contact.create({
    data: {
      organizationId,
      phone,
      name: parsed.data.name,
      email: parsed.data.email,
      tags: parsed.data.tags ?? [],
      metadata: (parsed.data.metadata ?? null) as Prisma.InputJsonValue,
    },
  });
  return created(res, contact);
}

export async function updateContact(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const contact = await prisma.contact.findFirst({ where: { id, organizationId } });
  if (!contact) return notFound(res);

  const updated = await prisma.contact.update({
    where: { id },
    data: {
      ...(parsed.data.phone !== undefined && { phone: parsed.data.phone }),
      ...(parsed.data.name !== undefined && { name: parsed.data.name }),
      ...(parsed.data.email !== undefined && { email: parsed.data.email }),
      ...(parsed.data.tags !== undefined && { tags: parsed.data.tags }),
      ...(parsed.data.metadata !== undefined && { metadata: parsed.data.metadata as Prisma.InputJsonValue }),
    },
  });
  return success(res, updated);
}

export async function deleteContact(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const contact = await prisma.contact.findFirst({ where: { id, organizationId } });
  if (!contact) return notFound(res);
  await prisma.contact.delete({ where: { id } });
  return success(res, null, 'Contact deleted');
}

export async function importContacts(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const contactsData = z.array(createSchema).safeParse(req.body.contacts);
  if (!contactsData.success) return error(res, 'Invalid contacts data', 422);

  let imported = 0;
  let skipped = 0;

  for (const c of contactsData.data) {
    try {
      const phone = normalizePhone(c.phone);
      await prisma.contact.upsert({
        where: { organizationId_phone: { organizationId, phone } },
        create: {
          organizationId,
          phone,
          name: c.name,
          email: c.email,
          tags: c.tags ?? [],
          metadata: (c.metadata ?? null) as Prisma.InputJsonValue,
        },
        update: {
          ...(c.name !== undefined && { name: c.name }),
          ...(c.email !== undefined && { email: c.email }),
          ...(c.tags !== undefined && { tags: c.tags }),
          ...(c.metadata !== undefined && { metadata: c.metadata as Prisma.InputJsonValue }),
        },
      });
      imported++;
    } catch {
      skipped++;
    }
  }

  return success(res, { imported, skipped }, `Imported ${imported} contacts`);
}

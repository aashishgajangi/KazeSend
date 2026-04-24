import { Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { success, created, error, notFound } from '../utils/response';
import { env } from '../config/env';

const createSchema = z.object({
  whatsappAccountId: z.string().uuid(),
  name: z.string().min(1).regex(/^[a-z0-9_]+$/, 'Name must be lowercase with underscores only'),
  language: z.string().default('en_US'),
  category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']),
  components: z.array(z.unknown()),
});

function zodMsg(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}

export async function listTemplates(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const templates = await prisma.messageTemplate.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
  });
  return success(res, templates);
}

export async function createTemplate(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return error(res, zodMsg(parsed.error), 422);

  const account = await prisma.whatsAppAccount.findFirst({
    where: { id: parsed.data.whatsappAccountId, organizationId },
  });
  if (!account) return notFound(res, 'WhatsApp account not found');

  try {
    const metaRes = await fetch(
      `${env.WHATSAPP_API_BASE}/${env.WHATSAPP_API_VERSION}/${account.wabaId}/message_templates`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${account.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: parsed.data.name,
          language: parsed.data.language,
          category: parsed.data.category,
          components: parsed.data.components,
        }),
      }
    );
    const metaData = await metaRes.json() as { id?: string; error?: { message: string; error_user_msg?: string } };

    if (!metaRes.ok || !metaData.id) {
      const msg = metaData.error?.error_user_msg || metaData.error?.message || 'Meta API error';
      return error(res, msg, 422);
    }

    const template = await prisma.messageTemplate.create({
      data: {
        whatsappAccountId: parsed.data.whatsappAccountId,
        organizationId,
        name: parsed.data.name,
        language: parsed.data.language,
        category: parsed.data.category,
        components: parsed.data.components as object[],
        waTemplateId: metaData.id,
        status: 'PENDING',
      },
    });
    return created(res, template);
  } catch (err2) {
    return error(res, `Failed to submit template: ${err2 instanceof Error ? err2.message : 'Unknown error'}`);
  }
}

export async function syncTemplates(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const accounts = await prisma.whatsAppAccount.findMany({ where: { organizationId } });
  let synced = 0;

  for (const account of accounts) {
    const metaRes = await fetch(
      `${env.WHATSAPP_API_BASE}/${env.WHATSAPP_API_VERSION}/${account.wabaId}/message_templates?fields=id,name,status,category,language,components&limit=100`,
      { headers: { Authorization: `Bearer ${account.accessToken}` } }
    );
    const metaData = await metaRes.json() as {
      data?: { id: string; name: string; status: string; category: string; language: string; components?: object[] }[]
    };
    if (!metaData.data) continue;

    for (const t of metaData.data) {
      const existing = await prisma.messageTemplate.findFirst({
        where: { organizationId, waTemplateId: t.id },
      });

      if (existing) {
        await prisma.messageTemplate.update({
          where: { id: existing.id },
          data: { status: t.status as never, category: t.category as never },
        });
      } else {
        await prisma.messageTemplate.create({
          data: {
            organizationId,
            whatsappAccountId: account.id,
            waTemplateId: t.id,
            name: t.name,
            language: t.language || 'en_US',
            category: t.category as never,
            status: t.status as never,
            components: (t.components || []) as object[],
          },
        });
      }
      synced++;
    }
  }

  const templates = await prisma.messageTemplate.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
  });
  return success(res, { templates, synced }, `Synced ${synced} templates from Meta`);
}

export async function deleteTemplate(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const id = req.params.id as string;
  const template = await prisma.messageTemplate.findFirst({
    where: { id, organizationId },
  });
  if (!template) return notFound(res);

  if (template.waTemplateId) {
    const account = await prisma.whatsAppAccount.findUnique({
      where: { id: template.whatsappAccountId },
    });
    if (account) {
      await fetch(
        `${env.WHATSAPP_API_BASE}/${env.WHATSAPP_API_VERSION}/${account.wabaId}/message_templates?hsm_id=${template.waTemplateId}&name=${template.name}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${account.accessToken}` } }
      ).catch(() => {});
    }
  }

  await prisma.messageTemplate.delete({ where: { id } });
  return success(res, null, 'Template deleted');
}

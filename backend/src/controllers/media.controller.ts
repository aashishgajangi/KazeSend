import { Response } from 'express';
import prisma from '../config/prisma';
import { AuthRequest } from '../types';
import { error, notFound } from '../utils/response';
import { getMediaUrl, uploadMedia } from '../services/whatsapp.service';

export async function proxyMedia(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const mediaId = req.params.mediaId as string;
  const conversationId = req.query.conversationId as string;

  if (!conversationId) return error(res, 'conversationId is required', 400);

  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, organizationId },
    include: { whatsappAccount: { select: { accessToken: true } } },
  });
  if (!conv) return notFound(res, 'Conversation not found');

  const mediaUrl = await getMediaUrl(mediaId, conv.whatsappAccount.accessToken);
  if (!mediaUrl) return error(res, 'Could not fetch media URL from WhatsApp');

  const mediaRes = await fetch(mediaUrl, {
    headers: { Authorization: `Bearer ${conv.whatsappAccount.accessToken}` },
  });

  if (!mediaRes.ok) return error(res, 'Failed to download media', 502);

  const contentType = mediaRes.headers.get('content-type') || 'application/octet-stream';
  const buffer = await mediaRes.arrayBuffer();

  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(Buffer.from(buffer));
}

export async function uploadMediaFile(req: AuthRequest, res: Response) {
  const { organizationId } = req.user!;
  const file = req.file;
  const conversationId = req.body.conversationId as string;

  if (!file) return error(res, 'No file provided', 400);
  if (!conversationId) return error(res, 'conversationId is required', 400);

  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, organizationId },
    include: { whatsappAccount: { select: { phoneNumberId: true, accessToken: true } } },
  });
  if (!conv) return notFound(res, 'Conversation not found');

  const result = await uploadMedia(
    conv.whatsappAccount.phoneNumberId,
    conv.whatsappAccount.accessToken,
    file.buffer,
    file.mimetype,
    file.originalname,
  ) as { id?: string; error?: { message: string } };

  if (!result.id) {
    return error(res, result.error?.message || 'Failed to upload media to WhatsApp');
  }

  return res.json({ success: true, data: { mediaId: result.id, mimeType: file.mimetype, filename: file.originalname } });
}

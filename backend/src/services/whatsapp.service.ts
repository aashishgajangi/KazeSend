import { env } from '../config/env';

const BASE = `${env.WHATSAPP_API_BASE}/${env.WHATSAPP_API_VERSION}`;

interface SendTextOptions {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  body: string;
}

interface SendTemplateOptions {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  language: string;
  components?: unknown[];
}

interface SendMediaOptions {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  type: 'image' | 'video' | 'audio' | 'document';
  mediaId?: string;
  mediaUrl?: string;
  caption?: string;
  filename?: string;
}

async function post(url: string, token: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json() as { messages?: { id: string }[]; error?: { message: string } };
  if (!res.ok) throw new Error(data?.error?.message || `WhatsApp API error: ${res.status}`);
  return data;
}

export async function sendTextMessage(opts: SendTextOptions) {
  return post(`${BASE}/${opts.phoneNumberId}/messages`, opts.accessToken, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: opts.to,
    type: 'text',
    text: { body: opts.body, preview_url: false },
  });
}

export async function sendTemplateMessage(opts: SendTemplateOptions) {
  return post(`${BASE}/${opts.phoneNumberId}/messages`, opts.accessToken, {
    messaging_product: 'whatsapp',
    to: opts.to,
    type: 'template',
    template: {
      name: opts.templateName,
      language: { code: opts.language },
      components: opts.components || [],
    },
  });
}

export async function sendMediaMessage(opts: SendMediaOptions) {
  const mediaPayload: Record<string, unknown> = {};
  if (opts.mediaId) mediaPayload.id = opts.mediaId;
  else if (opts.mediaUrl) mediaPayload.link = opts.mediaUrl;
  if (opts.caption) mediaPayload.caption = opts.caption;
  if (opts.filename) mediaPayload.filename = opts.filename;

  return post(`${BASE}/${opts.phoneNumberId}/messages`, opts.accessToken, {
    messaging_product: 'whatsapp',
    to: opts.to,
    type: opts.type,
    [opts.type]: mediaPayload,
  });
}

export async function markMessageRead(phoneNumberId: string, accessToken: string, messageId: string) {
  return post(`${BASE}/${phoneNumberId}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    status: 'read',
    message_id: messageId,
  });
}

export async function getMediaUrl(mediaId: string, accessToken: string): Promise<string> {
  const res = await fetch(`${BASE}/${mediaId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json() as { url?: string };
  return data.url || '';
}

export async function uploadMedia(
  phoneNumberId: string,
  accessToken: string,
  fileBuffer: Uint8Array,
  mimeType: string,
  filename: string
) {
  const url = `${BASE}/${phoneNumberId}/media`;
  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('file', new Blob([fileBuffer as Uint8Array<ArrayBuffer>], { type: mimeType }), filename);
  formData.append('type', mimeType);

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  return res.json();
}

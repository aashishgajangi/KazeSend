import { Request } from 'express';
import { UserRole } from '@prisma/client';

export interface AuthPayload {
  userId: string;
  email: string;
  organizationId: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export interface WhatsAppTextContent {
  body: string;
}

export interface WhatsAppTemplateContent {
  name: string;
  language: string;
  components?: unknown[];
}

export interface WhatsAppMediaContent {
  id?: string;
  link?: string;
  caption?: string;
  filename?: string;
}

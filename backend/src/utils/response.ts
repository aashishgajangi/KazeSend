import { Response } from 'express';
import { ApiResponse } from '../types';

export function success<T>(res: Response, data: T, message?: string, status = 200) {
  const body: ApiResponse<T> = { success: true, data, message };
  return res.status(status).json(body);
}

export function created<T>(res: Response, data: T, message?: string) {
  return success(res, data, message, 201);
}

export function error(res: Response, message: string, status = 400) {
  const body: ApiResponse = { success: false, error: message };
  return res.status(status).json(body);
}

export function notFound(res: Response, message = 'Not found') {
  return error(res, message, 404);
}

export function unauthorized(res: Response, message = 'Unauthorized') {
  return error(res, message, 401);
}

export function forbidden(res: Response, message = 'Forbidden') {
  return error(res, message, 403);
}

export function serverError(res: Response, message = 'Internal server error') {
  return error(res, message, 500);
}

import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'Route not found.',
    code: 'NOT_FOUND',
  });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.message,
      code: error.code,
    });
    return;
  }

  // Handle malformed JSON bodies rejected by express.json()
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error as { status?: unknown }).status === 400 &&
    error instanceof SyntaxError
  ) {
    res.status(400).json({
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    });
    return;
  }

  console.error('Unhandled server error:', error);
  res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_SERVER_ERROR',
  });
}

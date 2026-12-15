import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'api_error') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ message: 'Route not found', code: 'not_found' });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: 'Invalid request data',
      code: 'validation_error',
      issues: error.flatten()
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message, code: error.code });
    return;
  }

  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.', code: 'server_error' });
}

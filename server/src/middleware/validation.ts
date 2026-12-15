import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny, z } from 'zod';
import { randomId } from '../utils/crypto.js';

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  req.requestId = randomId();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid request data', code: 'validation_error', issues: error.flatten() });
        return;
      }
      next(error);
    }
  };
}

export const languageSchema = z.enum(['en', 'rw']);

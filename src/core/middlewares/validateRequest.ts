import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../errors/ValidationError';

/**
 * Generic request validation middleware.
 * Can be extended with schema validators (Joi/Zod) in future phases.
 */
export function validateRequest(schema?: any) {
  return (req: Request, res: Response, next: NextFunction) => {
    // TODO: Implement validation with schema library
    // For now, just pass through
    next();
  };
}

export default validateRequest;

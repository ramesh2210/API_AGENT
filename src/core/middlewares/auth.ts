import { Request, Response, NextFunction } from 'express';

/**
 * Placeholder auth middleware.
 * In future phases, implement JWT/API key validation here.
 */
export function auth(req: Request, res: Response, next: NextFunction) {
  // TODO: Implement authentication logic
  next();
}

export default auth;

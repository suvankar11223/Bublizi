import { Request, Response, NextFunction } from 'express';
import mongoSanitize from 'express-mongo-sanitize';

const options = { replaceWith: '_' };

/**
 * Renames keys such as "$gt" so request data can't act as MongoDB operators.
 * The package's own middleware assigns req.query, which is read-only in Express 5,
 * so every request failed. Use this after the body parsers.
 */
export function sanitizeRequest(req: Request, _res: Response, next: NextFunction) {
  if (mongoSanitize.has(req.body) || mongoSanitize.has(req.query as any)) {
    console.warn(`[SECURITY] Sanitized request keys from ${req.ip}`);
  }
  if (req.body) mongoSanitize.sanitize(req.body, options);
  Object.defineProperty(req, 'query', {
    value: mongoSanitize.sanitize({ ...req.query }, options),
    configurable: true,
    enumerable: true,
    writable: true,
  });
  next();
}

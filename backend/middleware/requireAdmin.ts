import { Request, Response, NextFunction } from 'express';

/** Use after authenticateToken. Admins are MongoDB user IDs listed in ADMIN_USER_IDS; nobody is an admin by default. */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const admins = (process.env.ADMIN_USER_IDS || '').split(',').map((id) => id.trim()).filter(Boolean);
  const userId = (req as any).userId;
  if (!userId || !admins.includes(String(userId))) {
    return res.status(403).json({ success: false, msg: 'Admin access required' });
  }
  next();
}

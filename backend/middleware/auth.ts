import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { clerkClient } from '@clerk/clerk-sdk-node';

export const authenticateToken = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

  if (!token) {
    return res.status(401).json({ success: false, msg: 'Access token required' });
  }

  try {
    // Try to verify as Clerk token first
    try {
      // Verify the Clerk session token - simplified approach
      const payload = await clerkClient.verifyToken(token);
      
      if (payload && payload.sub) {
        // Get user from Clerk
        const clerkUser = await clerkClient.users.getUser(payload.sub);
        
        // Avoid logging personal profile data or authentication metadata.
        
        (req as any).user = {
          id: clerkUser.id,
          userId: clerkUser.id, // For backward compatibility
          email: clerkUser.emailAddresses[0]?.emailAddress,
          name: clerkUser.firstName || clerkUser.username || 'User',
          avatar: clerkUser.imageUrl || clerkUser.profileImageUrl || null,
        };
        
        
        return next();
      }
    } catch (clerkError) {
      // If Clerk verification fails, try JWT (for backward compatibility)
      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        return res.status(503).json({ success: false, msg: 'JWT authentication is not configured' });
      }
      const decoded = jwt.verify(token, jwtSecret);
      (req as any).user = decoded;
      return next();
    }
  } catch (error) {
    return res.status(403).json({ success: false, msg: 'Invalid or expired token' });
  }
};


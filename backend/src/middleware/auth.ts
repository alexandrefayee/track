import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler';
import { prisma } from '../utils/prisma';

export interface JwtPayload {
  userId: string;
  spotifyId: string;
}

export async function requireAuth(
  req: Request & { user?: { id: string; spotifyId: string } },
  _res: Response,
  next: NextFunction
) {
  const auth = req.headers.authorization;
  const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;

  if (!token) {
    return next(new AppError('Unauthorized', 401));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });
    if (!user) return next(new AppError('User not found', 401));
    req.user = { id: user.id, spotifyId: user.spotifyId };
    next();
  } catch {
    next(new AppError('Invalid or expired token', 401));
  }
}

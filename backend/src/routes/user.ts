import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../utils/prisma';

export const userRoutes = Router();

userRoutes.get('/profile', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, spotifyId: true, displayName: true, email: true, avatarUrl: true },
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

userRoutes.get('/library', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const limit = Math.min(parseInt(String(req.query.limit || '200'), 10) || 200, 200);
  const userTracks = await prisma.userTrack.findMany({
    where: { userId, action: 'saved' },
    include: { track: true },
    orderBy: { discoveredAt: 'desc' },
    take: limit,
  });
  res.json(userTracks.map((ut) => ({ ...ut.track, discoveredAt: ut.discoveredAt })));
});

import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../utils/prisma';

export const playlistsRoutes = Router();

playlistsRoutes.get('/', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const playlists = await prisma.playlist.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
  });
  res.json(playlists.map((p) => ({ id: p.id, spotifyId: p.spotifyId, name: p.name, imageUrl: p.imageUrl, trackCount: p.trackCount })));
});

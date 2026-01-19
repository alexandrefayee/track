import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { syncUserFromSpotify } from '../services/sync.service';

export const syncRoutes = Router();

syncRoutes.post('/spotify', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await syncUserFromSpotify(userId);
    res.json({ ok: true });
  } catch (e) {
    console.error('Sync error:', e);
    res.status(500).json({ error: 'Sync failed' });
  }
});

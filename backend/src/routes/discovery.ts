import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { getDiscoveryFeed, recordTrackAction } from '../services/discovery.service';

export const discoveryRoutes = Router();

discoveryRoutes.get('/feed', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const limit = Math.min(parseInt(String(req.query.limit || '20'), 10) || 20, 50);
  try {
    const tracks = await getDiscoveryFeed(userId, limit);
    res.json({ tracks });
  } catch (e) {
    console.error('Discovery feed error:', e);
    res.status(500).json({ error: 'Failed to load feed' });
  }
});

discoveryRoutes.post('/track-action', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const { trackId, action } = req.body as { trackId?: string; action?: string };
  if (!trackId || !['saved', 'skipped', 'listened'].includes(String(action))) {
    return res.status(400).json({ error: 'trackId and action (saved|skipped|listened) required' });
  }
  try {
    await recordTrackAction(userId, String(trackId), action as 'saved' | 'skipped' | 'listened');
    res.json({ ok: true });
  } catch (e) {
    console.error('Track action error:', e);
    res.status(500).json({ error: 'Failed to record action' });
  }
});

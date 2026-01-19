import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { getMastery, getMasteryStats, getBadges } from '../services/mastery.service';

export const masteryRoutes = Router();

masteryRoutes.get('/genres', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const data = await getMastery(userId);
    res.json(data);
  } catch (e) {
    console.error('Mastery genres error:', e);
    res.status(500).json({ error: 'Failed to load mastery' });
  }
});

masteryRoutes.get('/stats', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const data = await getMasteryStats(userId);
    res.json(data);
  } catch (e) {
    console.error('Mastery stats error:', e);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

masteryRoutes.get('/badges', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const data = await getBadges(userId);
    res.json(data);
  } catch (e) {
    console.error('Mastery badges error:', e);
    res.status(500).json({ error: 'Failed to load badges' });
  }
});

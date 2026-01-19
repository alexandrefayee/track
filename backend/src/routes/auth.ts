import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getAuthUrl, exchangeCodeForTokens, getSpotifyUser } from '../services/spotify.service';
import { prisma } from '../utils/prisma';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const authRoutes = Router();

authRoutes.post('/spotify', (req: Request, res: Response) => {
  const appRedirectUri = (req.body?.redirectUri as string) || 'track://auth/callback';
  const authUrl = getAuthUrl(appRedirectUri);
  res.json({ authUrl, redirectUri: appRedirectUri });
});

authRoutes.get('/callback', async (req: Request, res: Response) => {
  const { code, state, error } = req.query;
  let appRedirectUri = 'track://auth/callback';

  if (error) {
    return res.redirect(`${appRedirectUri}?error=${encodeURIComponent(String(error))}`);
  }
  if (!code || typeof code !== 'string') {
    return res.redirect(`${appRedirectUri}?error=missing_code`);
  }
  try {
    if (state && typeof state === 'string') {
      try {
        const decoded = JSON.parse(Buffer.from(state, 'base64url').toString());
        if (decoded.appRedirectUri) appRedirectUri = decoded.appRedirectUri;
      } catch {
        /* use default */
      }
    }
    const tokens = await exchangeCodeForTokens(code);
    const spotifyUser = await getSpotifyUser(tokens.access_token);
    const tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    const user = await prisma.user.upsert({
      where: { spotifyId: spotifyUser.id },
      create: {
        spotifyId: spotifyUser.id,
        email: spotifyUser.email ?? null,
        displayName: spotifyUser.display_name ?? null,
        avatarUrl: spotifyUser.images?.[0]?.url ?? null,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        tokenExpiresAt,
      },
      update: {
        email: spotifyUser.email ?? undefined,
        displayName: spotifyUser.display_name ?? undefined,
        avatarUrl: spotifyUser.images?.[0]?.url ?? undefined,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        tokenExpiresAt,
      },
    });

    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET must be set');
    const token = jwt.sign(
      { userId: user.id, spotifyId: user.spotifyId },
      secret,
      { expiresIn: '30d' }
    );

    const sep = appRedirectUri.includes('?') ? '&' : '?';
    return res.redirect(`${appRedirectUri}${sep}token=${encodeURIComponent(token)}`);
  } catch (e) {
    console.error('Auth callback error:', e);
    return res.redirect(`${appRedirectUri}?error=auth_failed`);
  }
});

authRoutes.get('/me', requireAuth, async (req: Request & { user?: { id: string; spotifyId: string } }, res: Response) => {
  const uid = req.user?.id;
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });
  const user = await prisma.user.findUnique({
    where: { id: uid },
    select: { id: true, spotifyId: true, displayName: true, email: true, avatarUrl: true },
  });
  if (!user) throw new AppError('User not found', 404);
  res.json(user);
});

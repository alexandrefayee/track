import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../utils/prisma';
import { createSpotifyApi, getAccessTokenForUser } from '../services/spotify.service';
import { updateMasteryForTrack } from '../services/mastery.service';

export const tracksRoutes = Router();

tracksRoutes.post('/save', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const { trackId } = req.body as { trackId?: string };
  if (!trackId) return res.status(400).json({ error: 'trackId required' });

  const track = await prisma.track.findFirst({
    where: { OR: [{ id: trackId }, { spotifyId: trackId }] },
  });
  if (!track) return res.status(404).json({ error: 'Track not found' });

  const accessToken = await getAccessTokenForUser(userId);
  const api = createSpotifyApi(accessToken);

  await api.put('/me/tracks', null, { params: { ids: track.spotifyId } });

  await prisma.userTrack.upsert({
    where: { userId_trackId: { userId, trackId: track.id } },
    create: { userId, trackId: track.id, action: 'saved' },
    update: { action: 'saved' },
  });
  await updateMasteryForTrack(userId, track.id).catch(() => {});

  res.json({ ok: true });
});

tracksRoutes.post('/add-to-playlist', requireAuth, async (req: Request & { user?: { id: string } }, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const { trackId, playlistId } = req.body as { trackId?: string; playlistId?: string };
  if (!trackId || !playlistId) return res.status(400).json({ error: 'trackId and playlistId required' });

  const track = await prisma.track.findFirst({
    where: { OR: [{ id: trackId }, { spotifyId: trackId }] },
  });
  if (!track) return res.status(404).json({ error: 'Track not found' });

  const playlist = await prisma.playlist.findFirst({
    where: { userId, OR: [{ id: playlistId }, { spotifyId: playlistId }] },
  });
  if (!playlist) return res.status(404).json({ error: 'Playlist not found' });

  const accessToken = await getAccessTokenForUser(userId);
  const api = createSpotifyApi(accessToken);

  await api.post(`/playlists/${playlist.spotifyId}/tracks`, {
    uris: ['spotify:track:' + track.spotifyId],
  });

  await prisma.userTrack.upsert({
    where: { userId_trackId: { userId, trackId: track.id } },
    create: { userId, trackId: track.id, action: 'saved', playlistId: playlist.spotifyId },
    update: { action: 'saved', playlistId: playlist.spotifyId },
  });
  await updateMasteryForTrack(userId, track.id).catch(() => {});

  res.json({ ok: true });
});

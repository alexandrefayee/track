import { prisma } from '../utils/prisma';
import { get, set, invalidate } from '../utils/cache';
import { createSpotifyApi, getAccessTokenForUser } from '../services/spotify.service';

interface SpotifyTrackItem {
  id: string;
  name: string;
  artists: { id: string; name: string }[];
  album: { name: string; images: { url: string }[] };
  duration_ms?: number;
  preview_url?: string | null;
}

export interface DiscoveryTrack {
  id: string;
  spotifyId: string;
  name: string;
  artistName: string;
  artistId: string;
  albumName: string | null;
  albumArtUrl: string | null;
  previewUrl: string | null;
  durationMs: number | null;
  genres: string[];
}

export async function getDiscoveryFeed(userId: string, limit = 20): Promise<DiscoveryTrack[]> {
  const cacheKey = `feed:${userId}:${limit}`;
  const cached = get<DiscoveryTrack[]>(cacheKey);
  if (cached) return cached;

  const accessToken = await getAccessTokenForUser(userId);
  const api = createSpotifyApi(accessToken);

  // Excluded: user's saved and skipped (by spotify track id)
  const excluded = await prisma.userTrack.findMany({
    where: { userId, action: { in: ['saved', 'skipped'] } },
    include: { track: { select: { spotifyId: true } } },
  });
  const excludedIds = new Set(excluded.map((ut) => ut.track.spotifyId));

  // Top artists for seeds
  const topRes = await api.get<{ items: { id: string }[] }>(
    '/me/top/artists?limit=15&time_range=medium_term'
  ).catch(() => ({ data: { items: [] } }));
  let seedArtistIds = (topRes.data?.items ?? []).map((a) => a.id).filter(Boolean);

  // If we have few top artists, get related to expand
  if (seedArtistIds.length < 5) {
    const topTracksRes = await api.get<{ items: { artists: { id: string }[] }[] }>(
      '/me/top/tracks?limit=5&time_range=medium_term'
    ).catch(() => ({ data: { items: [] } }));
    for (const t of topTracksRes.data?.items ?? []) {
      for (const a of t.artists ?? []) {
        if (a?.id && !seedArtistIds.includes(a.id)) seedArtistIds.push(a.id);
      }
    }
  }

  // Get some related artists to diversify
  const relatedIds: string[] = [];
  for (const aid of seedArtistIds.slice(0, 3)) {
    const relRes = await api.get<{ artists: { id: string }[] }>(`/artists/${aid}/related-artists`).catch(() => ({ data: { artists: [] } }));
    for (const a of relRes.data?.artists ?? []) {
      if (a?.id && !seedArtistIds.includes(a.id) && !relatedIds.includes(a.id)) {
        relatedIds.push(a.id);
        if (relatedIds.length >= 10) break;
      }
    }
    if (relatedIds.length >= 10) break;
  }
  seedArtistIds = [...seedArtistIds, ...relatedIds];

  const collected: SpotifyTrackItem[] = [];
  const seen = new Set<string>();

  // Call recommendations with different seed combinations
  for (let i = 0; collected.length < limit && i < seedArtistIds.length; i += 2) {
    const seeds = seedArtistIds.slice(i, i + 2);
    if (seeds.length === 0) break;
    const recRes = await api.get<{ tracks: SpotifyTrackItem[] }>(
      `/recommendations?seed_artists=${seeds.join(',')}&limit=30`
    ).catch(() => ({ data: { tracks: [] } }));
    for (const t of recRes.data?.tracks ?? []) {
      if (t?.id && !seen.has(t.id) && !excludedIds.has(t.id)) {
        seen.add(t.id);
        collected.push(t);
        if (collected.length >= limit) break;
      }
    }
  }

  // Upsert tracks and get genres from artists
  const out: DiscoveryTrack[] = [];
  for (const t of collected) {
    const artistIds = (t.artists ?? []).map((a) => a.id).filter(Boolean);
    let genres: string[] = [];
    if (artistIds.length > 0) {
      const artRes = await api.get<{ artists: { genres: string[] }[] }>(
        '/artists?ids=' + artistIds.slice(0, 5).join(',')
      ).catch(() => ({ data: { artists: [] } }));
      const g = new Set<string>();
      for (const a of artRes.data?.artists ?? []) {
        (a?.genres ?? []).forEach((x) => g.add(x));
      }
      genres = Array.from(g);
    }

    const track = await prisma.track.upsert({
      where: { spotifyId: t.id },
      create: {
        spotifyId: t.id,
        name: t.name,
        artistName: t.artists?.[0]?.name ?? 'Unknown',
        artistId: t.artists?.[0]?.id ?? '',
        albumName: t.album?.name ?? null,
        albumArtUrl: t.album?.images?.[0]?.url ?? null,
        previewUrl: t.preview_url ?? null,
        durationMs: t.duration_ms ?? null,
        genres,
      },
      update: {
        name: t.name,
        artistName: t.artists?.[0]?.name ?? 'Unknown',
        artistId: t.artists?.[0]?.id ?? '',
        albumName: t.album?.name ?? null,
        albumArtUrl: t.album?.images?.[0]?.url ?? null,
        previewUrl: t.preview_url ?? null,
        durationMs: t.duration_ms ?? null,
        genres,
      },
    });

    out.push({
      id: track.id,
      spotifyId: track.spotifyId,
      name: track.name,
      artistName: track.artistName,
      artistId: track.artistId,
      albumName: track.albumName,
      albumArtUrl: track.albumArtUrl,
      previewUrl: track.previewUrl,
      durationMs: track.durationMs,
      genres: track.genres,
    });
  }

  set(cacheKey, out);
  return out;
}

export async function recordTrackAction(
  userId: string,
  trackId: string,
  action: 'saved' | 'skipped' | 'listened'
): Promise<void> {
  const track = await prisma.track.findFirst({
    where: { OR: [{ id: trackId }, { spotifyId: trackId }] },
  });
  if (!track) throw new Error('Track not found');
  await prisma.userTrack.upsert({
    where: { userId_trackId: { userId, trackId: track.id } },
    create: { userId, trackId: track.id, action },
    update: { action },
  });
  if (action === 'saved' || action === 'skipped') {
    for (const lim of [20, 30, 50]) invalidate(`feed:${userId}:${lim}`);
  }
}

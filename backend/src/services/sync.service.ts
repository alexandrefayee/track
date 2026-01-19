import { prisma } from '../utils/prisma';
import { createSpotifyApi, getAccessTokenForUser, getSpotifyUser } from '../services/spotify.service';

interface SpotifyTrack {
  id: string;
  name: string;
  artists: { id: string; name: string }[];
  album: { name: string; images: { url: string }[] };
  duration_ms?: number;
  preview_url?: string | null;
}

export async function syncUserFromSpotify(userId: string): Promise<void> {
  const accessToken = await getAccessTokenForUser(userId);
  const api = createSpotifyApi(accessToken);

  const me = await getSpotifyUser(accessToken);
  await prisma.user.update({
    where: { id: userId },
    data: {
      displayName: me.display_name ?? undefined,
      email: me.email ?? undefined,
      avatarUrl: me.images?.[0]?.url ?? undefined,
    },
  });

  // Top artists
  const topArtistsRes = await api.get<{ items: { id: string; name: string; genres: string[] }[] }>(
    '/me/top/artists?limit=50&time_range=medium_term'
  ).catch(() => ({ data: { items: [] } }));

  // Top tracks
  const topTracksRes = await api.get<{ items: SpotifyTrack[] }>(
    '/me/top/tracks?limit=50&time_range=medium_term'
  ).catch(() => ({ data: { items: [] } }));

  // Recently played
  const recentRes = await api.get<{ items: { track: SpotifyTrack }[] }>(
    '/me/player/recently-played?limit=50'
  ).catch(() => ({ data: { items: [] } }));

  // Playlists
  const playlistsRes = await api.get<{
    items: { id: string; name: string; images: { url: string }[]; tracks: { total: number } }[];
  }>('/me/playlists?limit=50').catch(() => ({ data: { items: [] } }));

  for (const p of playlistsRes.data?.items ?? []) {
    await prisma.playlist.upsert({
      where: { userId_spotifyId: { userId, spotifyId: p.id } },
      create: {
        userId,
        spotifyId: p.id,
        name: p.name,
        imageUrl: p.images?.[0]?.url ?? null,
        trackCount: p.tracks?.total ?? 0,
      },
      update: {
        name: p.name,
        imageUrl: p.images?.[0]?.url ?? undefined,
        trackCount: p.tracks?.total ?? undefined,
        syncedAt: new Date(),
      },
    });
  }

  // Saved tracks (library) - paginated
  let offset = 0;
  const limit = 50;
  const allSaved: SpotifyTrack[] = [];
  while (true) {
    const libRes = await api.get<{ items: { track: SpotifyTrack }[]; next: string | null }>(
      `/me/tracks?limit=${limit}&offset=${offset}`
    );
    const items = libRes.data.items ?? [];
    for (const it of items) {
      if (it.track?.id) allSaved.push(it.track);
    }
    if (!libRes.data.next) break;
    offset += limit;
  }

  // Collect all tracks to upsert
  const tracksToUpsert: SpotifyTrack[] = [
    ...(topTracksRes.data?.items ?? []),
    ...(recentRes.data?.items ?? []).map((i) => i.track).filter(Boolean),
    ...allSaved,
  ];
  const seen = new Set<string>();
  const unique: SpotifyTrack[] = [];
  for (const t of tracksToUpsert) {
    if (t?.id && !seen.has(t.id)) {
      seen.add(t.id);
      unique.push(t);
    }
  }

  // Get artist genres for top artists
  const artistGenres: Record<string, string[]> = {};
  for (const a of topArtistsRes.data?.items ?? []) {
    artistGenres[a.id] = a.genres ?? [];
  }
  // Fetch extra artists we don't have genres for
  const needGenres = new Set<string>();
  for (const t of unique) {
    for (const a of t.artists ?? []) {
      if (a?.id && !artistGenres[a.id]) needGenres.add(a.id);
    }
  }
  const needList = Array.from(needGenres);
  for (let i = 0; i < needList.length; i += 50) {
    const batch = needList.slice(i, i + 50);
    const artRes = await api.get<{ artists: { id: string; genres: string[] }[] }>(
      '/artists?ids=' + batch.join(',')
    ).catch(() => ({ data: { artists: [] } }));
    for (const a of artRes.data?.artists ?? []) {
      if (a?.id) artistGenres[a.id] = a.genres ?? [];
    }
  }

  const savedSet = new Set(allSaved.map((t) => t.id));

  for (const t of unique) {
    const genres: string[] = [];
    for (const a of t.artists ?? []) {
      (artistGenres[a.id] ?? []).forEach((g) => genres.push(g));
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
        genres: [...new Set(genres)],
      },
      update: {
        name: t.name,
        artistName: t.artists?.[0]?.name ?? 'Unknown',
        artistId: t.artists?.[0]?.id ?? '',
        albumName: t.album?.name ?? null,
        albumArtUrl: t.album?.images?.[0]?.url ?? null,
        previewUrl: t.preview_url ?? null,
        durationMs: t.duration_ms ?? null,
        genres: [...new Set(genres)],
      },
    });

    if (savedSet.has(t.id)) {
      await prisma.userTrack.upsert({
        where: { userId_trackId: { userId, trackId: track.id } },
        create: { userId, trackId: track.id, action: 'saved' },
        update: { action: 'saved' },
      });
    }
  }
}

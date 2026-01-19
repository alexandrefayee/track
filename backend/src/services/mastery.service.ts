import { prisma } from '../utils/prisma';

export async function updateMasteryForTrack(userId: string, trackId: string): Promise<void> {
  const track = await prisma.track.findUnique({ where: { id: trackId } });
  if (!track || track.genres.length === 0) return;

  for (const genre of track.genres) {
    const saved = await prisma.userTrack.findMany({
      where: { userId, action: 'saved' },
      include: { track: { select: { artistId: true, genres: true } } },
    });
    const inGenre = saved.filter((ut) => ut.track.genres.includes(genre));
    const artistsDiscovered = new Set(inGenre.map((ut) => ut.track.artistId)).size;
    const tracksDiscovered = inGenre.length;

    const points = artistsDiscovered + tracksDiscovered / 2;
    const level = Math.max(1, Math.floor(Math.sqrt(points)));
    const pointsForCurrent = level * level;
    const pointsForNext = (level + 1) * (level + 1);
    const progress = Math.min(1, Math.max(0, (points - pointsForCurrent) / (pointsForNext - pointsForCurrent)));

    await prisma.genreMastery.upsert({
      where: { userId_genre: { userId, genre } },
      create: {
        userId,
        genre,
        level,
        artistsDiscovered,
        tracksDiscovered,
        subGenresTouched: 0,
        progress,
      },
      update: {
        level,
        artistsDiscovered,
        tracksDiscovered,
        progress,
      },
    });
  }
}

export async function getMastery(userId: string) {
  return prisma.genreMastery.findMany({
    where: { userId },
    orderBy: { level: 'desc' },
  });
}

export async function getMasteryStats(userId: string) {
  const masteries = await prisma.genreMastery.findMany({ where: { userId } });
  const savedCount = await prisma.userTrack.count({ where: { userId, action: 'saved' } });
  const totalArtists = new Set(
    (await prisma.userTrack.findMany({
      where: { userId, action: 'saved' },
      include: { track: { select: { artistId: true } } },
    }))
      .map((ut) => ut.track.artistId)
      .filter(Boolean)
  ).size;
  const genresTouched = masteries.length;
  const maxLevel = masteries.length ? Math.max(...masteries.map((m) => m.level)) : 0;
  return {
    totalTracksDiscovered: savedCount,
    totalArtistsDiscovered: totalArtists,
    genresTouched: genresTouched,
    highestLevel: maxLevel,
  };
}

const BADGES = [
  { id: 'first_save', name: 'First Steps', desc: 'Save your first track', minTracks: 1 },
  { id: 'ten_tracks', name: 'Collector', desc: 'Save 10 tracks', minTracks: 10 },
  { id: 'fifty_tracks', name: 'Music Hunter', desc: 'Save 50 tracks', minTracks: 50 },
  { id: 'genre_explorer', name: 'Genre Explorer', desc: 'Explore 3 genres', minGenres: 3 },
  { id: 'genre_master', name: 'Genre Curious', desc: 'Explore 5 genres', minGenres: 5 },
  { id: 'level_five', name: 'Rising Star', desc: 'Reach level 5 in any genre', minLevel: 5 },
];

export async function getBadges(userId: string) {
  const stats = await getMasteryStats(userId);
  const masteries = await prisma.genreMastery.findMany({ where: { userId } });
  const maxLevel = masteries.length ? Math.max(...masteries.map((m) => m.level)) : 0;

  return BADGES.filter((b) => {
    if ('minTracks' in b && b.minTracks) return stats.totalTracksDiscovered >= b.minTracks;
    if ('minGenres' in b && b.minGenres) return stats.genresTouched >= b.minGenres;
    if ('minLevel' in b && b.minLevel) return maxLevel >= b.minLevel;
    return false;
  });
}

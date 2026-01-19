import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { api } from '../services/api.service';

interface GenreMastery {
  id: string;
  genre: string;
  level: number;
  artistsDiscovered: number;
  tracksDiscovered: number;
  progress: number;
}

interface MasteryStats {
  totalTracksDiscovered: number;
  totalArtistsDiscovered: number;
  genresTouched: number;
  highestLevel: number;
}

interface Badge {
  id: string;
  name: string;
  desc: string;
}

export function GenreMasteryScreen() {
  const [genres, setGenres] = useState<GenreMastery[]>([]);
  const [stats, setStats] = useState<MasteryStats | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = useCallback(async () => {
    try {
      const [g, s, b] = await Promise.all([
        api.get<GenreMastery[]>('/mastery/genres'),
        api.get<MasteryStats>('/mastery/stats'),
        api.get<Badge[]>('/mastery/badges'),
      ]);
      setGenres(g.data ?? []);
      setStats(s.data ?? null);
      setBadges(b.data ?? []);
    } catch {
      setGenres([]);
      setStats(null);
      setBadges([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1DB954" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch(); }} tintColor="#1DB954" />
      }
    >
      <Text style={styles.header}>Genre Mastery</Text>

      {stats && (
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Discovery Score</Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{stats.totalTracksDiscovered}</Text>
              <Text style={styles.statLabel}>Tracks</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{stats.totalArtistsDiscovered}</Text>
              <Text style={styles.statLabel}>Artists</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{stats.genresTouched}</Text>
              <Text style={styles.statLabel}>Genres</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>Lv.{stats.highestLevel}</Text>
              <Text style={styles.statLabel}>Top</Text>
            </View>
          </View>
        </View>
      )}

      {badges.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Badges</Text>
          <View style={styles.badgesRow}>
            {badges.map((b) => (
              <View key={b.id} style={styles.badge}>
                <Text style={styles.badgeName}>{b.name}</Text>
                <Text style={styles.badgeDesc}>{b.desc}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>By Genre</Text>
        {genres.length === 0 ? (
          <Text style={styles.empty}>Save tracks from the Discover feed to build your genre mastery.</Text>
        ) : (
          genres.map((g) => (
            <View key={g.id} style={styles.genreCard}>
              <View style={styles.genreHead}>
                <Text style={styles.genreName}>{g.genre}</Text>
                <Text style={styles.genreLevel}>Level {g.level}</Text>
              </View>
              <View style={styles.progressBg}>
                <View style={[styles.progressFill, { width: `${Math.round(g.progress * 100)}%` }]} />
              </View>
              <Text style={styles.genreMeta}>
                {g.tracksDiscovered} tracks · {g.artistsDiscovered} artists
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  content: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },
  header: { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 16 },
  statsCard: { backgroundColor: '#1a1a1a', borderRadius: 12, padding: 16, marginBottom: 24 },
  statsTitle: { fontSize: 14, color: '#888', marginBottom: 12 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700', color: '#fff' },
  statLabel: { fontSize: 12, color: '#666', marginTop: 2 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 12 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: { backgroundColor: '#1a1a1a', padding: 12, borderRadius: 10, minWidth: 120 },
  badgeName: { fontSize: 14, fontWeight: '600', color: '#1DB954' },
  badgeDesc: { fontSize: 11, color: '#888', marginTop: 2 },
  genreCard: { backgroundColor: '#1a1a1a', borderRadius: 12, padding: 14, marginBottom: 10 },
  genreHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  genreName: { fontSize: 16, fontWeight: '600', color: '#fff', textTransform: 'capitalize' },
  genreLevel: { fontSize: 13, color: '#1DB954', fontWeight: '600' },
  progressBg: { height: 6, backgroundColor: '#333', borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', backgroundColor: '#1DB954', borderRadius: 3 },
  genreMeta: { fontSize: 12, color: '#666' },
  empty: { color: '#666', fontSize: 14 },
});

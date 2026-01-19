import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api.service';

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

interface RecentTrack {
  id: string;
  name: string;
  artistName: string;
  albumArtUrl: string | null;
}

export function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const [stats, setStats] = useState<MasteryStats | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [recent, setRecent] = useState<RecentTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const fetch = useCallback(async () => {
    try {
      const [s, b, r] = await Promise.all([
        api.get<MasteryStats>('/mastery/stats'),
        api.get<Badge[]>('/mastery/badges'),
        api.get<RecentTrack[]>('/user/library?limit=10'),
      ]);
      setStats(s.data ?? null);
      setBadges(b.data ?? []);
      setRecent(r.data ?? []);
    } catch {
      setStats(null);
      setBadges([]);
      setRecent([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const onSync = useCallback(async () => {
    setSyncing(true);
    try {
      await api.post('/sync/spotify');
      await refreshUser();
      await fetch();
    } catch {
      /* ignore */
    } finally {
      setSyncing(false);
    }
  }, [fetch, refreshUser]);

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
      <View style={styles.header}>
        {user?.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]} />
        )}
        <Text style={styles.displayName}>{user?.displayName || 'Listener'}</Text>
        {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.syncBtn} onPress={onSync} disabled={syncing}>
            <Text style={styles.syncBtnText}>{syncing ? 'Syncing…' : 'Sync from Spotify'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutBtnText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </View>

      {stats && (
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Discovery overview</Text>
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
          </View>
        </View>
      )}

      {badges.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Badges</Text>
          <View style={styles.badgesRow}>
            {badges.slice(0, 6).map((b) => (
              <View key={b.id} style={styles.badge}>
                <Text style={styles.badgeName}>{b.name}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recently discovered</Text>
        {recent.length === 0 ? (
          <Text style={styles.empty}>Save tracks from Discover to see them here.</Text>
        ) : (
          recent.map((t) => (
            <View key={t.id} style={styles.trackRow}>
              {t.albumArtUrl ? (
                <Image source={{ uri: t.albumArtUrl }} style={styles.trackArt} />
              ) : (
                <View style={[styles.trackArt, styles.trackArtPh]} />
              )}
              <View style={styles.trackInfo}>
                <Text style={styles.trackName} numberOfLines={1}>{t.name}</Text>
                <Text style={styles.trackArtist} numberOfLines={1}>{t.artistName}</Text>
              </View>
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
  header: { alignItems: 'center', marginBottom: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, marginBottom: 12 },
  avatarPlaceholder: { backgroundColor: '#333' },
  displayName: { fontSize: 22, fontWeight: '700', color: '#fff', marginBottom: 4 },
  email: { fontSize: 14, color: '#888', marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 12 },
  syncBtn: { backgroundColor: '#1DB954', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  syncBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  logoutBtn: { backgroundColor: 'transparent', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#444' },
  logoutBtnText: { color: '#888', fontSize: 14 },
  statsCard: { backgroundColor: '#1a1a1a', borderRadius: 12, padding: 16, marginBottom: 24 },
  statsTitle: { fontSize: 14, color: '#888', marginBottom: 12 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '700', color: '#fff' },
  statLabel: { fontSize: 12, color: '#666', marginTop: 2 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 12 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { backgroundColor: '#1a1a1a', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  badgeName: { fontSize: 13, color: '#1DB954', fontWeight: '600' },
  trackRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  trackArt: { width: 48, height: 48, borderRadius: 6, marginRight: 12 },
  trackArtPh: { backgroundColor: '#333' },
  trackInfo: { flex: 1 },
  trackName: { fontSize: 15, color: '#fff', fontWeight: '500' },
  trackArtist: { fontSize: 13, color: '#666', marginTop: 2 },
  empty: { color: '#666', fontSize: 14 },
});

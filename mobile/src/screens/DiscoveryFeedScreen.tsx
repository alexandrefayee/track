import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { TrackCard, Track } from '../components/TrackCard';
import { api } from '../services/api.service';

interface PlaylistItem {
  id: string;
  spotifyId: string;
  name: string;
  imageUrl: string | null;
  trackCount: number;
}

export function DiscoveryFeedScreen() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playlistTrack, setPlaylistTrack] = useState<Track | null>(null);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);

  const fetchFeed = useCallback(async () => {
    try {
      const { data } = await api.get<{ tracks: Track[] }>('/discovery/feed?limit=30');
      setTracks(data.tracks ?? []);
    } catch {
      setTracks([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  const onSave = useCallback((t: Track) => {
    setTracks((prev) => prev.filter((x) => x.id !== t.id));
    api.post('/discovery/track-action', { trackId: t.id, action: 'saved' }).catch(() => {});
    api.post('/tracks/save', { trackId: t.id }).catch(() => {});
  }, []);

  const onSkip = useCallback((t: Track) => {
    setTracks((prev) => prev.filter((x) => x.id !== t.id));
    api.post('/discovery/track-action', { trackId: t.id, action: 'skipped' }).catch(() => {});
  }, []);

  const onAddToPlaylist = useCallback((t: Track) => {
    setPlaylistTrack(t);
    setPlaylistsLoading(true);
    api.get<PlaylistItem[]>('/playlists')
      .then((r) => setPlaylists(r.data ?? []))
      .catch(() => setPlaylists([]))
      .finally(() => setPlaylistsLoading(false));
  }, []);

  const onSelectPlaylist = useCallback((playlistId: string) => {
    if (!playlistTrack) return;
    api.post('/tracks/add-to-playlist', { trackId: playlistTrack.id, playlistId }).catch(() => {});
    api.post('/discovery/track-action', { trackId: playlistTrack.id, action: 'saved' }).catch(() => {});
    setTracks((prev) => prev.filter((x) => x.id !== playlistTrack.id));
    setPlaylistTrack(null);
  }, [playlistTrack]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1DB954" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Discover</Text>
      <Modal visible={!!playlistTrack} transparent animationType="slide">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPlaylistTrack(null)}>
          <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalTitle}>Add to playlist</Text>
            {playlistsLoading ? (
              <ActivityIndicator color="#1DB954" style={{ marginVertical: 24 }} />
            ) : (
              <ScrollView style={styles.playlistList}>
                {playlists.map((p) => (
                  <TouchableOpacity key={p.id} style={styles.playlistRow} onPress={() => onSelectPlaylist(p.id)}>
                    <Text style={styles.playlistName}>{p.name}</Text>
                    <Text style={styles.playlistCount}>{p.trackCount} tracks</Text>
                  </TouchableOpacity>
                ))}
                {playlists.length === 0 && !playlistsLoading && (
                  <Text style={styles.empty}>No playlists. Sync first from Profile.</Text>
                )}
              </ScrollView>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TrackCard
            track={item}
            onSave={() => onSave(item)}
            onSkip={() => onSkip(item)}
            onAddToPlaylist={() => onAddToPlaylist(item)}
            isPlaying={playingId === item.id}
            onPlayPause={() => setPlayingId((p) => (p === item.id ? null : item.id))}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchFeed(); }} tintColor="#1DB954" />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No recommendations right now. Pull to refresh.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a' },
  header: { fontSize: 28, fontWeight: '700', color: '#fff', margin: 16, marginBottom: 8 },
  empty: { color: '#666', textAlign: 'center', marginTop: 48, fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: 400 },
  modalTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 16 },
  playlistList: { maxHeight: 300 },
  playlistRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#333' },
  playlistName: { fontSize: 16, color: '#fff' },
  playlistCount: { fontSize: 12, color: '#888', marginTop: 2 },
});

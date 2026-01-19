import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Audio } from 'expo-av';

export interface Track {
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

interface TrackCardProps {
  track: Track;
  onSave: () => void;
  onSkip: () => void;
  onAddToPlaylist: () => void;
  isPlaying: boolean;
  onPlayPause: () => void;
}

export function TrackCard({
  track,
  onSave,
  onSkip,
  onAddToPlaylist,
  isPlaying,
  onPlayPause,
}: TrackCardProps) {
  const [loading, setLoading] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const translateX = useSharedValue(0);

  const loadAndPlay = async () => {
    if (!track.previewUrl) return;
    setLoading(true);
    try {
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
      }
      const { sound: s } = await Audio.Sound.createAsync(
        { uri: track.previewUrl },
        { shouldPlay: true }
      );
      setSound(s);
      s.setOnPlaybackStatusUpdate((st) => {
        if (st.isLoaded && st.didJustFinish) {
          s.unloadAsync();
          setSound(null);
          onPlayPause();
        }
      });
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const stop = async () => {
    if (sound) {
      await sound.stopAsync();
      await sound.unloadAsync();
      setSound(null);
    }
  };

  useEffect(() => {
    if (isPlaying && track.previewUrl) loadAndPlay();
    else stop();
    return () => {
      stop();
    };
  }, [isPlaying]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = e.translationX;
    })
    .onEnd((e) => {
      const thresh = 120;
      const v = e.velocityX;
      if (e.translationX > thresh || v > 400) {
        translateX.value = withSpring(500, { damping: 20 }, () => runOnJS(onSave)());
      } else if (e.translationX < -thresh || v < -400) {
        translateX.value = withSpring(-500, { damping: 20 }, () => runOnJS(onSkip)());
      } else {
        translateX.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, animatedStyle]}>
        <View style={styles.art}>
          {track.albumArtUrl ? (
            <Image source={{ uri: track.albumArtUrl }} style={styles.artImg} />
          ) : (
            <View style={[styles.artImg, styles.artPlaceholder]} />
          )}
        </View>
        <Text style={styles.name} numberOfLines={1}>{track.name}</Text>
        <Text style={styles.artist} numberOfLines={1}>{track.artistName}</Text>
        {track.genres.length > 0 && (
          <View style={styles.genres}>
            {track.genres.slice(0, 3).map((g) => (
              <View key={g} style={styles.genreChip}>
                <Text style={styles.genreText}>{g}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.skipBtn]}
            onPress={onSkip}
            accessibilityLabel="Skip"
          >
            <Text style={styles.actionText}>Skip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.playBtn]}
            onPress={onPlayPause}
            disabled={!track.previewUrl || loading}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play preview'}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.actionText}>{isPlaying ? 'Pause' : 'Play'}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.addBtn]}
            onPress={onAddToPlaylist}
            accessibilityLabel="Add to playlist"
          >
            <Text style={styles.actionText}>+ Playlist</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.saveBtn]}
            onPress={onSave}
            accessibilityLabel="Save to Spotify"
          >
            <Text style={styles.actionText}>Save</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  art: { alignSelf: 'center', marginBottom: 12 },
  artImg: { width: 160, height: 160, borderRadius: 8 },
  artPlaceholder: { backgroundColor: '#333' },
  name: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 4 },
  artist: { fontSize: 14, color: '#888', marginBottom: 8 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  genreChip: { backgroundColor: '#333', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  genreText: { fontSize: 11, color: '#aaa' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  skipBtn: { backgroundColor: '#333' },
  playBtn: { backgroundColor: '#444' },
  addBtn: { backgroundColor: '#2a2a2a' },
  saveBtn: { backgroundColor: '#1DB954' },
  actionText: { color: '#fff', fontSize: 13, fontWeight: '600' },
});

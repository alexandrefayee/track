import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api.service';

export function LoginScreen() {
  const { login } = useAuth();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const onLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const redirectUri = makeRedirectUri({ path: 'auth/callback' });
      const { data } = await api.post<{ authUrl: string; redirectUri?: string }>('/auth/spotify', { redirectUri });
      const finalRedirect = data.redirectUri ?? redirectUri;
      const result = await WebBrowser.openAuthSessionAsync(data.authUrl, finalRedirect);
      if (result?.type === 'success' && result.url) {
        const url = new URL(result.url);
        const token = url.searchParams.get('token') ?? (() => {
          const hash = url.hash?.replace('#', '');
          if (!hash) return null;
          const m = hash.split('&').find((s) => s.startsWith('token='));
          return m ? m.split('=')[1] : null;
        })();
        if (token) await login(token);
        else setError('Could not get token from callback.');
      } else if (result?.type !== 'dismiss' && result?.type !== 'cancel') {
        setError('Login was cancelled or failed.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Music Discovery</Text>
      <Text style={styles.subtitle}>Discover new tracks and level up your genre mastery</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity style={styles.button} onPress={onLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Continue with Spotify</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0a0a0a' },
  title: { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#888', marginBottom: 32, textAlign: 'center' },
  error: { color: '#e55', marginBottom: 16 },
  button: { backgroundColor: '#1DB954', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 24, minWidth: 200, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});

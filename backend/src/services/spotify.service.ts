import axios, { AxiosInstance } from 'axios';
import { prisma } from '../utils/prisma';

const SPOTIFY_ACCOUNTS = 'https://accounts.spotify.com';
const SPOTIFY_API = 'https://api.spotify.com/v1';
const TOKEN_BUFFER_MS = 60 * 1000;

export async function getAccessTokenForUser(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');
  if (new Date(user.tokenExpiresAt).getTime() - TOKEN_BUFFER_MS > Date.now()) {
    return user.accessToken;
  }
  const { access_token, expires_in } = await refreshAccessToken(user.refreshToken);
  await prisma.user.update({
    where: { id: userId },
    data: { accessToken: access_token, tokenExpiresAt: new Date(Date.now() + expires_in * 1000) },
  });
  return access_token;
}

export interface SpotifyTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface SpotifyUser {
  id: string;
  email?: string;
  display_name?: string | null;
  images?: { url: string }[];
}

export function getAuthUrl(appRedirectUri: string): string {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  if (!clientId || !redirectUri) throw new Error('SPOTIFY_CLIENT_ID and SPOTIFY_REDIRECT_URI must be set');
  const state = Buffer.from(JSON.stringify({ appRedirectUri })).toString('base64url');
  const scopes = [
    'user-read-email',
    'user-read-private',
    'user-read-recently-played',
    'user-top-read',
    'user-library-read',
    'user-read-playback-position',
    'playlist-read-private',
    'playlist-modify-public',
    'playlist-modify-private',
    'user-library-modify',
  ].join(' ');
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: scopes,
    state,
    show_dialog: 'false',
  });
  return `${SPOTIFY_ACCOUNTS}/authorize?${params}`;
}

export async function exchangeCodeForTokens(code: string): Promise<SpotifyTokens> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_ID_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) throw new Error('Spotify env vars must be set');
  const { data } = await axios.post<SpotifyTokens>(
    `${SPOTIFY_ACCOUNTS}/api/token`,
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    }),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
      },
    }
  );
  return data;
}

export async function refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_ID_SECRET;
  if (!clientId || !clientSecret) throw new Error('Spotify env vars must be set');
  const { data } = await axios.post<{ access_token: string; expires_in: number }>(
    `${SPOTIFY_ACCOUNTS}/api/token`,
    new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
      },
    }
  );
  return data;
}

export async function getSpotifyUser(accessToken: string): Promise<SpotifyUser> {
  const { data } = await axios.get<SpotifyUser>(`${SPOTIFY_API}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return data;
}

export function createSpotifyApi(accessToken: string): AxiosInstance {
  return axios.create({
    baseURL: SPOTIFY_API,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export interface UserTokens {
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: Date;
}

export async function getValidAccessToken(
  tokens: UserTokens,
  refreshFn: (refreshToken: string) => Promise<{ access_token: string; expires_in: number }>
): Promise<string> {
  const bufferMs = 60 * 1000;
  if (new Date(tokens.tokenExpiresAt).getTime() - bufferMs > Date.now()) {
    return tokens.accessToken;
  }
  const { access_token } = await refreshFn(tokens.refreshToken);
  return access_token;
}

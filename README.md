# Track — Music Discovery App

A music discovery app that helps users discover new tracks and add them to Spotify playlists, while tracking genre mastery.

## Structure

- `backend/` — Node.js/TypeScript API (Express, Prisma, PostgreSQL)
- `mobile/` — React Native app (Expo)

## Prerequisites

- Node.js 18+
- PostgreSQL
- [Spotify Developer App](https://developer.spotify.com/dashboard) (Client ID, Client Secret)

## Backend Setup

```bash
cd backend
cp env.example .env
# Edit .env: DATABASE_URL, SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_ID_SECRET,
# SPOTIFY_REDIRECT_URI (e.g. http://localhost:3001/api/auth/callback), JWT_SECRET

npm install
npx prisma generate
npx prisma db push   # or: npx prisma migrate dev
npm run dev
```

## Mobile Setup

```bash
cd mobile
# Set EXPO_PUBLIC_API_URL in .env or .env.local if not using http://localhost:3001

npm install
npx expo start
```

Run on iOS simulator, Android emulator, or Expo Go. For OAuth, ensure `SPOTIFY_REDIRECT_URI` matches your backend (and that the app scheme `track` is used for the post-login redirect).

## API

- `POST /api/auth/spotify` — Start Spotify OAuth (body: `{ redirectUri? }`)
- `GET /api/auth/callback` — OAuth callback (used by Spotify)
- `GET /api/auth/me` — Current user (Bearer token)
- `POST /api/sync/spotify` — Sync user data from Spotify
- `GET /api/discovery/feed?limit=20` — Discovery feed
- `POST /api/discovery/track-action` — `{ trackId, action: 'saved'|'skipped'|'listened' }`
- `POST /api/tracks/save` — `{ trackId }` — Save to Spotify library
- `POST /api/tracks/add-to-playlist` — `{ trackId, playlistId }`
- `GET /api/playlists` — User playlists
- `GET /api/mastery/genres` — Genre mastery
- `GET /api/mastery/stats` — Discovery stats
- `GET /api/mastery/badges` — Badges
- `GET /api/user/profile` — Profile
- `GET /api/user/library?limit=200` — Saved tracks
# track
# track
# track
# track
# track

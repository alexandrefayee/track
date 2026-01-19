import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { authRoutes } from './routes/auth';
import { syncRoutes } from './routes/sync';
import { userRoutes } from './routes/user';
import { discoveryRoutes } from './routes/discovery';
import { tracksRoutes } from './routes/tracks';
import { masteryRoutes } from './routes/mastery';
import { playlistsRoutes } from './routes/playlists';
import { errorHandler } from './middleware/errorHandler';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: 'Too many requests' },
  skip: (req) => req.path === '/api/auth/callback' || req.path === '/api/health',
}));

app.use('/api/auth', authRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/user', userRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/tracks', tracksRoutes);
app.use('/api/mastery', masteryRoutes);
app.use('/api/playlists', playlistsRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

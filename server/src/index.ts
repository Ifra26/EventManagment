import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initDatabase } from './db.js';
import authRoutes from './routes/auth.js';
import uploadRoutes from './routes/uploads.js';
import eventRoutes from './routes/events.js';
import categoryRoutes from './routes/categories.js';
import participantRoutes from './routes/participants.js';
import emailRoutes from './routes/emails.js';
import credentialRoutes, { publicCredentialRouter } from './routes/credentials.js';
import attendanceRoutes from './routes/attendance.js';
import announcementRoutes from './routes/announcements.js';
import teamRoutes from './routes/team.js';
import brandKitRoutes from './routes/brandKit.js';
import designRoutes from './routes/designs.js';
import aiRoutes from './routes/ai.js';
import dashboardRoutes from './routes/dashboard.js';
import designRoutes from './routes/designs.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || '../uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'XEGVA API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/events/:eventId/categories', categoryRoutes);
app.use('/api/events/:eventId/participants', participantRoutes);
app.use('/api/events/:eventId/attendance', attendanceRoutes);
app.use('/api/events/:eventId/announcements', announcementRoutes);
app.use('/api/events/:eventId/team', teamRoutes);
app.use('/api/events/:eventId/brand-kit', brandKitRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', publicCredentialRouter);
app.use('/api', emailRoutes);
app.use('/api', credentialRoutes);
app.use('/api', designRoutes);
app.use('/api', dashboardRoutes);

// Serve built frontend in production if present
const clientDist = path.resolve(process.cwd(), '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(err?.status || 500).json({ error: err?.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`XEGVA API running at http://localhost:${PORT}`);
});

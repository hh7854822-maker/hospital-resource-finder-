import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, ROOT_DIR } from './config.js';
import { initDatabase } from './db.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalLimiter } from './middleware/rateLimiters.js';
import { createHospitalsRouter } from './routes/hospitals.js';
import { createReviewsRouter } from './routes/reviews.js';
import { createAuthRouter } from './routes/auth.js';
import { createStatusRouter } from './routes/status.js';
import { createAdminRouter } from './routes/admin.js';
import { createDoctorsRouter } from './routes/doctors.js';
import { createSpecialtiesRouter } from './routes/specialties.js';

/**
 * Builds the Express application bound to the provided SQLite database.
 * @param {{ db?: import('better-sqlite3').Database, dbPath?: string }} [options]
 */
export function createApp(options = {}) {
  const db = options.db || initDatabase(options.dbPath || config.dbPath);
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
          workerSrc: ["'self'", 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: [
            "'self'",
            'data:',
            'blob:',
            'https://*.tile.openstreetmap.org',
            'https://unpkg.com',
          ],
          connectSrc: ["'self'", 'blob:', 'data:'],
        },
      },
    })
  );

  const allowedOrigins = config.corsOrigin.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || config.nodeEnv === 'production') {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use('/api', generalLimiter);

  // Health & data-freshness metadata
  app.get('/api/health', (req, res) => {
    const hRow = db.prepare('SELECT COUNT(*) AS count, MAX(verified_on) AS latest_verified_on FROM hospitals').get();
    const dRow = db.prepare('SELECT COUNT(*) AS count FROM doctors').get();
    res.json({
      status: 'ok',
      db: 'connected',
      hospitalCount: hRow.count,
      doctorCount: dRow.count,
      latestVerifiedOn: hRow.latest_verified_on || null,
      timestamp: new Date().toISOString(),
    });
  });

  // Public & Admin API routes
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/hospitals', createHospitalsRouter(db));
  app.use('/api', createDoctorsRouter(db));
  app.use('/api', createSpecialtiesRouter(db));
  app.use('/api', createReviewsRouter(db));
  app.use('/api/admin', createStatusRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  app.use('/api', notFoundHandler);

  // Serve built frontend in production
  const distDir = path.join(ROOT_DIR, 'frontend', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return { app, db };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const { app } = createApp();
  app.listen(config.port, () => {
    console.log(
      `[API] Hospital Resource Finder listening on http://localhost:${config.port} (${config.nodeEnv})`
    );
  });
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const BACKEND_DIR = path.resolve(__dirname, '..');

const rootEnvPath = path.join(ROOT_DIR, '.env');
const backendEnvPath = path.join(BACKEND_DIR, '.env');
let envLoaded = false;

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
  envLoaded = true;
} else if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
  envLoaded = true;
}

if (!envLoaded && process.env.NODE_ENV !== 'test') {
  console.warn(
    '[WARN] No .env file found. Falling back to safe demo defaults (PORT=5000, Bengaluru city center).'
  );
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  jwtSecret: process.env.JWT_SECRET || 'demo-dev-secret-change-in-production-2025',
  defaultCityLat: Number(process.env.DEFAULT_CITY_LAT) || 12.9716,
  defaultCityLng: Number(process.env.DEFAULT_CITY_LNG) || 77.5946,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  dbPath: process.env.DB_PATH || path.join(BACKEND_DIR, 'data', 'hospitals.db'),
  nodeEnv: process.env.NODE_ENV || 'development',
};

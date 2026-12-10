import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

export const RESOURCE_CATEGORIES = [
  'Emergency Department',
  'ICU',
  'Ambulance Services',
  'Blood Bank',
  'Pharmacy',
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const ACCESSIBILITY_FEATURES = [
  'wheelchair_access',
  'ramp',
  'accessible_washroom',
  'lift',
  'braille_signage',
  'sign_language',
  'stretcher_lift_ambulance',
];

export const HOSPITAL_STATUSES = [
  'Accepting emergencies',
  'Busy',
  'Diverting',
  'Closed',
];

export const HOSPITAL_TYPES = ['government', 'private', 'trust'];

/**
 * Initializes the SQLite database schema and indexes.
 * Supports real official-source data with nullable unverified fields (never guessed).
 * @param {string} [dbPath] Path to SQLite file or ':memory:'
 * @returns {import('better-sqlite3').Database}
 */
export function initDatabase(dbPath = config.dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('government', 'private', 'trust')),
      address TEXT NOT NULL,
      area TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      phone TEXT,
      email TEXT,
      website TEXT,
      open_24x7 INTEGER CHECK(open_24x7 IS NULL OR open_24x7 IN (0, 1)),
      opening_hours_json TEXT NOT NULL DEFAULT '{}',
      status TEXT CHECK(status IS NULL OR status IN ('Accepting emergencies', 'Busy', 'Diverting', 'Closed')),
      status_updated_at TEXT,
      source_url TEXT NOT NULL,
      verified_on TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'partial' CHECK(data_quality IN ('verified', 'partial')),
      data_source TEXT NOT NULL DEFAULT 'official_website'
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK(category IN (
        'Emergency Department',
        'ICU',
        'Ambulance Services',
        'Blood Bank',
        'Pharmacy'
      )),
      available INTEGER CHECK(available IS NULL OR available IN (0, 1)),
      total INTEGER,
      free INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT,
      source_url TEXT,
      verified_on TEXT,
      data_quality TEXT NOT NULL DEFAULT 'partial' CHECK(data_quality IN ('verified', 'partial')),
      data_source TEXT NOT NULL DEFAULT 'official_website',
      UNIQUE(hospital_id, category),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blood_stock (
      hospital_id INTEGER NOT NULL,
      blood_group TEXT NOT NULL CHECK(blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
      units INTEGER,
      updated_at TEXT,
      source_url TEXT,
      verified_on TEXT,
      PRIMARY KEY (hospital_id, blood_group),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS accessibility (
      hospital_id INTEGER NOT NULL,
      feature TEXT NOT NULL CHECK(feature IN (
        'wheelchair_access',
        'ramp',
        'accessible_washroom',
        'lift',
        'braille_signage',
        'sign_language',
        'stretcher_lift_ambulance'
      )),
      available INTEGER CHECK(available IS NULL OR available IN (0, 1)),
      PRIMARY KEY (hospital_id, feature),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      qualification TEXT,
      specialty TEXT NOT NULL,
      department TEXT,
      designation TEXT,
      photo_url TEXT DEFAULT NULL,
      source_url TEXT NOT NULL,
      verified_on TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'verified' CHECK(data_quality IN ('verified', 'partial')),
      data_source TEXT NOT NULL DEFAULT 'official_website',
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS doctor_timings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time TEXT,
      end_time TEXT,
      mode TEXT NOT NULL DEFAULT 'OPD' CHECK(mode IN ('OPD', 'online', 'appointment')),
      notes TEXT,
      source_url TEXT NOT NULL,
      verified_on TEXT NOT NULL,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS specialties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      synonyms_json TEXT NOT NULL DEFAULT '[]',
      keywords_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'hospital_admin')),
      hospital_id INTEGER,
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL,
      user_id INTEGER,
      device_token TEXT,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      reported INTEGER NOT NULL DEFAULT 0 CHECK(reported IN (0, 1)),
      hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0, 1)),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      hospital_id INTEGER,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_hospitals_lat_lng ON hospitals(lat, lng);
    CREATE INDEX IF NOT EXISTS idx_hospitals_status ON hospitals(status);
    CREATE INDEX IF NOT EXISTS idx_services_category ON services(category);
    CREATE INDEX IF NOT EXISTS idx_services_hospital_cat ON services(hospital_id, category, available);
    CREATE INDEX IF NOT EXISTS idx_doctors_hospital ON doctors(hospital_id);
    CREATE INDEX IF NOT EXISTS idx_doctors_specialty ON doctors(specialty);
    CREATE INDEX IF NOT EXISTS idx_doctor_timings_doc_day ON doctor_timings(doctor_id, day_of_week);
    CREATE INDEX IF NOT EXISTS idx_reviews_hospital ON reviews(hospital_id, hidden, created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_hospital ON audit_log(hospital_id, created_at);
  `);

  return db;
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import {
  ACCESSIBILITY_FEATURES,
  BLOOD_GROUPS,
  RESOURCE_CATEGORIES,
  initDatabase,
} from './db.js';
import { config } from './config.js';
import { SPECIALTIES_SEED } from './data/specialtiesData.js';
import { VERIFIED_JSON_PATH, buildVerifiedFromCache } from './collector.js';

/**
 * Seeds SQLite strictly from verified official Bengaluru hospital records,
 * curated specialty catalog, and local admin accounts.
 * Never fabricates ratings, bed counts, blood stock, or timings.
 * @param {import('better-sqlite3').Database} db
 */
export function seedDatabase(db) {
  let payload;
  if (fs.existsSync(VERIFIED_JSON_PATH)) {
    payload = JSON.parse(fs.readFileSync(VERIFIED_JSON_PATH, 'utf8'));
  } else {
    const hospitals = buildVerifiedFromCache('2026-12-03');
    payload = { verified_on: '2026-12-03', hospitals };
  }

  const hospitals = payload.hospitals || [];
  const passwordHash = bcrypt.hashSync('Admin@12345', 10);

  let doctorCount = 0;
  let timingCount = 0;

  db.transaction(() => {
    db.exec(`
      DELETE FROM audit_log;
      DELETE FROM reviews;
      DELETE FROM users;
      DELETE FROM doctor_timings;
      DELETE FROM doctors;
      DELETE FROM specialties;
      DELETE FROM accessibility;
      DELETE FROM blood_stock;
      DELETE FROM services;
      DELETE FROM hospitals;
      DELETE FROM sqlite_sequence;
    `);

    const insertSpec = db.prepare(`
      INSERT INTO specialties (name, synonyms_json, keywords_json)
      VALUES (?, ?, ?)
    `);
    for (const sp of SPECIALTIES_SEED) {
      insertSpec.run(
        sp.name,
        JSON.stringify(sp.synonyms || []),
        JSON.stringify(sp.keywords || [])
      );
    }

    const insertHospital = db.prepare(`
      INSERT INTO hospitals
      (name, type, address, area, city, lat, lng, phone, email, website, open_24x7, opening_hours_json, status, status_updated_at, source_url, verified_on, data_quality, data_source)
      VALUES (?, ?, ?, ?, 'Bengaluru', ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, 'official_website')
    `);

    const insertService = db.prepare(`
      INSERT INTO services (hospital_id, category, available, total, free, notes, updated_at, source_url, verified_on, data_quality, data_source)
      VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'official_website')
    `);

    const insertBlood = db.prepare(`
      INSERT INTO blood_stock (hospital_id, blood_group, units, updated_at, source_url, verified_on)
      VALUES (?, ?, NULL, NULL, ?, ?)
    `);

    const insertAccess = db.prepare(`
      INSERT INTO accessibility (hospital_id, feature, available)
      VALUES (?, ?, ?)
    `);

    const insertDoctor = db.prepare(`
      INSERT INTO doctors (hospital_id, name, qualification, specialty, department, designation, photo_url, source_url, verified_on, data_quality, data_source)
      VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'official_website')
    `);

    const insertTiming = db.prepare(`
      INSERT INTO doctor_timings (doctor_id, day_of_week, start_time, end_time, mode, notes, source_url, verified_on)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const h of hospitals) {
      const hRes = insertHospital.run(
        h.name,
        h.type,
        h.address,
        h.area,
        h.lat,
        h.lng,
        h.phone ?? null,
        h.email ?? null,
        h.website ?? null,
        h.open_24x7 === null || h.open_24x7 === undefined ? null : h.open_24x7 ? 1 : 0,
        JSON.stringify(h.opening_hours || {}),
        h.source_url,
        h.verified_on,
        h.data_quality
      );
      const hospId = Number(hRes.lastInsertRowid);

      for (const cat of RESOURCE_CATEGORIES) {
        const s = h.services?.[cat] || {
          available: null,
          total: null,
          free: null,
          notes: 'Not listed publicly, please call',
          source_url: h.source_url,
          verified_on: h.verified_on,
          data_quality: 'partial',
        };
        insertService.run(
          hospId,
          cat,
          s.available === null || s.available === undefined ? null : s.available ? 1 : 0,
          s.total ?? null,
          s.free ?? null,
          s.notes || '',
          s.source_url || h.source_url,
          s.verified_on || h.verified_on,
          s.data_quality || 'partial'
        );
      }

      for (const bg of BLOOD_GROUPS) {
        insertBlood.run(hospId, bg, h.source_url, h.verified_on);
      }

      for (const feat of ACCESSIBILITY_FEATURES) {
        const val = h.accessibility?.[feat];
        insertAccess.run(
          hospId,
          feat,
          val === undefined || val === null ? null : val ? 1 : 0
        );
      }

      for (const doc of h.doctors || []) {
        const dRes = insertDoctor.run(
          hospId,
          doc.name,
          doc.qualification ?? null,
          doc.specialty,
          doc.department ?? null,
          doc.designation ?? null,
          doc.source_url || h.source_url,
          doc.verified_on || h.verified_on,
          doc.data_quality || 'verified'
        );
        const docId = Number(dRes.lastInsertRowid);
        doctorCount++;

        for (const t of doc.timings || []) {
          insertTiming.run(
            docId,
            Number(t.day_of_week),
            t.start_time ?? null,
            t.end_time ?? null,
            t.mode || 'OPD',
            t.notes ?? null,
            t.source_url || doc.source_url || h.source_url,
            t.verified_on || doc.verified_on || h.verified_on
          );
          timingCount++;
        }
      }
    }

    const insertUser = db.prepare(`
      INSERT INTO users (email, password_hash, role, hospital_id)
      VALUES (?, ?, ?, ?)
    `);
    const superRes = insertUser.run('admin@demo.local', passwordHash, 'super_admin', null);
    if (hospitals.length >= 1) insertUser.run('admin.hosp1@demo.local', passwordHash, 'hospital_admin', 1);
    if (hospitals.length >= 11) insertUser.run('admin.hosp2@demo.local', passwordHash, 'hospital_admin', 11);
    if (hospitals.length >= 15) insertUser.run('admin.hosp3@demo.local', passwordHash, 'hospital_admin', 15);

    db.prepare(`
      INSERT INTO audit_log (user_id, hospital_id, action, details_json, created_at)
      VALUES (?, NULL, 'SYSTEM_SEED_OFFICIAL', ?, ?)
    `).run(
      Number(superRes.lastInsertRowid),
      JSON.stringify({ hospitals: hospitals.length, doctors: doctorCount, timings: timingCount, specialties: SPECIALTIES_SEED.length }),
      new Date().toISOString()
    );
  })();

  return {
    hospitals: hospitals.length,
    doctors: doctorCount,
    timings: timingCount,
    specialties: SPECIALTIES_SEED.length,
    users: 4,
  };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${config.dbPath}${suffix}`;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
  const db = initDatabase(config.dbPath);
  const summary = seedDatabase(db);
  console.log(
    `[SEED] Seeded ${summary.hospitals} verified hospitals, ${summary.doctors} doctors, ${summary.timings} OPD timing slots, and ${summary.specialties} specialties into ${config.dbPath}`
  );
  db.close();
}

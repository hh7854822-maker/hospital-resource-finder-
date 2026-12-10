import express from 'express';
import { query, param } from 'express-validator';
import { config } from '../config.js';
import { ACCESSIBILITY_FEATURES, HOSPITAL_TYPES } from '../db.js';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import { haversineDistanceKm } from '../utils/haversine.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getIstDayAndTime(now = new Date()) {
  const istMillis = now.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMillis);
  const day = ist.getUTCDay(); // 0=Sun..6=Sat
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return { day, minutes };
}

function parseMinutes(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function matchesTimeWindow(slot, windowName) {
  if (!windowName) return true;
  const start = parseMinutes(slot.start_time);
  const end = parseMinutes(slot.end_time);
  if (start === null || end === null) return false;
  if (windowName === 'morning') return start < 12 * 60 && end >= 6 * 60;
  if (windowName === 'afternoon') return start < 17 * 60 && end >= 12 * 60;
  if (windowName === 'evening') return end >= 17 * 60 || start >= 17 * 60;
  return true;
}

function isSlotAvailableNow(timings, istDay, istMinutes) {
  return timings.some((slot) => {
    if (Number(slot.day_of_week) !== istDay) return false;
    const s = parseMinutes(slot.start_time);
    const e = parseMinutes(slot.end_time);
    if (s === null || e === null) return false;
    return istMinutes >= s && istMinutes <= e;
  });
}

function resolveDayParam(dayParam, istDay) {
  if (dayParam === undefined || dayParam === '' || dayParam === 'any') return null;
  if (dayParam === 'today') return istDay;
  if (dayParam === 'tomorrow') return (istDay + 1) % 7;
  const num = Number(dayParam);
  return Number.isInteger(num) && num >= 0 && num <= 6 ? num : null;
}

export function hydrateDoctors(db, doctorRows, istNow = getIstDayAndTime(), selectedDay = null) {
  if (!doctorRows.length) return [];
  const docIds = doctorRows.map((d) => d.id);
  const placeholders = docIds.map(() => '?').join(',');

  const timingsRows = db
    .prepare(
      `SELECT * FROM doctor_timings
       WHERE doctor_id IN (${placeholders})
       ORDER BY day_of_week ASC, start_time ASC`
    )
    .all(...docIds);

  const timingsByDoc = new Map();
  for (const row of timingsRows) {
    if (!timingsByDoc.has(row.doctor_id)) timingsByDoc.set(row.doctor_id, []);
    timingsByDoc.get(row.doctor_id).push({
      id: row.id,
      day_of_week: row.day_of_week,
      day_name: DAY_NAMES[row.day_of_week],
      start_time: row.start_time,
      end_time: row.end_time,
      mode: row.mode,
      notes: row.notes,
      source_url: row.source_url,
      verified_on: row.verified_on,
    });
  }

  const targetDay = selectedDay !== null ? selectedDay : istNow.day;

  return doctorRows.map((d) => {
    const timings = timingsByDoc.get(d.id) || [];
    const todaySlots = timings.filter((t) => Number(t.day_of_week) === targetDay);

    let nextAvailableDay = null;
    if (todaySlots.length === 0 && timings.length > 0) {
      for (let offset = 1; offset <= 7; offset++) {
        const candidateDay = (targetDay + offset) % 7;
        const found = timings.find((t) => Number(t.day_of_week) === candidateDay);
        if (found) {
          nextAvailableDay = {
            day_of_week: candidateDay,
            day_name: DAY_NAMES[candidateDay],
            start_time: found.start_time,
            end_time: found.end_time,
          };
          break;
        }
      }
    }

    return {
      id: d.id,
      hospital_id: d.hospital_id,
      name: d.name,
      qualification: d.qualification,
      specialty: d.specialty,
      department: d.department,
      designation: d.designation,
      photo_url: d.photo_url,
      source_url: d.source_url,
      verified_on: d.verified_on,
      data_quality: d.data_quality,
      data_source: d.data_source,
      timings,
      today_timings: todaySlots,
      next_available_day: nextAvailableDay,
      listed_available_now: isSlotAvailableNow(timings, istNow.day, istNow.minutes),
    };
  });
}

/**
 * Creates doctor search and hospital doctor listing routes.
 * @param {import('better-sqlite3').Database} db
 */
export function createDoctorsRouter(db) {
  const router = express.Router();

  // GET /api/doctors?specialty=&lat=&lng=&radius=&day=&time=&type=&accessibility=
  router.get(
    '/doctors',
    [
      query('specialty').optional().isString().trim().isLength({ max: 120 }),
      query('lat').optional().isFloat({ min: -90, max: 90 }),
      query('lng').optional().isFloat({ min: -180, max: 180 }),
      query('radius').optional().isFloat({ min: 1, max: 100 }),
      query('day').optional().isIn(['any', 'today', 'tomorrow', '0', '1', '2', '3', '4', '5', '6']),
      query('time').optional().isIn(['any', 'morning', 'afternoon', 'evening', 'now']),
      query('type').optional().isIn(['all', ...HOSPITAL_TYPES]),
    ],
    handleValidation,
    (req, res) => {
      const userLat =
        req.query.lat !== undefined ? Number(req.query.lat) : config.defaultCityLat;
      const userLng =
        req.query.lng !== undefined ? Number(req.query.lng) : config.defaultCityLng;
      const radiusKm =
        req.query.radius !== undefined ? Number(req.query.radius) : 25;
      const specialtyQuery = (req.query.specialty || '').trim();
      const timeWindow =
        req.query.time && req.query.time !== 'any' ? req.query.time : null;
      const hospType =
        req.query.type && req.query.type !== 'all' ? req.query.type : null;

      const requestedAccess = req.query.accessibility
        ? String(req.query.accessibility)
            .split(',')
            .map((s) => s.trim())
            .filter((s) => ACCESSIBILITY_FEATURES.includes(s))
        : [];

      const istNow = getIstDayAndTime();
      const targetDay = resolveDayParam(req.query.day, istNow.day);

      // Expand specialty synonyms if present in specialties table
      let matchTerms = specialtyQuery ? [specialtyQuery.toLowerCase()] : [];
      if (specialtyQuery) {
        const specRow = db
          .prepare('SELECT name, synonyms_json FROM specialties WHERE LOWER(name) = LOWER(?)')
          .get(specialtyQuery);
        if (specRow) {
          const syns = JSON.parse(specRow.synonyms_json || '[]');
          matchTerms = [specRow.name.toLowerCase(), ...syns.map((s) => s.toLowerCase())];
        }
      }

      const latDelta = radiusKm / 110.574;
      const lngDelta = radiusKm / (111.32 * Math.cos((userLat * Math.PI) / 180));

      const sqlParts = [
        'SELECT * FROM hospitals WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?',
      ];
      const params = [
        userLat - latDelta,
        userLat + latDelta,
        userLng - lngDelta,
        userLng + lngDelta,
      ];

      if (hospType) {
        sqlParts.push('AND type = ?');
        params.push(hospType);
      }

      const rawHospitals = db.prepare(sqlParts.join(' ')).all(...params);
      const hospitalsInRadius = rawHospitals
        .map((h) => ({
          ...h,
          distance_km: haversineDistanceKm(userLat, userLng, h.lat, h.lng),
        }))
        .filter((h) => h.distance_km <= radiusKm)
        .sort((a, b) => a.distance_km - b.distance_km);

      if (!hospitalsInRadius.length) {
        return res.json({ count: 0, doctors: [], suggestedHospitals: [] });
      }

      const hospIds = hospitalsInRadius.map((h) => h.id);
      const placeholders = hospIds.map(() => '?').join(',');

      // Accessibility filter
      let allowedHospitalIds = new Set(hospIds);
      if (requestedAccess.length > 0) {
        const accRows = db
          .prepare(
            `SELECT hospital_id, feature, available FROM accessibility
             WHERE hospital_id IN (${placeholders}) AND available = 1`
          )
          .all(...hospIds);
        const accMap = new Map();
        for (const row of accRows) {
          if (!accMap.has(row.hospital_id)) accMap.set(row.hospital_id, new Set());
          accMap.get(row.hospital_id).add(row.feature);
        }
        allowedHospitalIds = new Set(
          hospIds.filter((hid) =>
            requestedAccess.every((f) => accMap.get(hid)?.has(f))
          )
        );
      }

      const filteredHospIds = hospIds.filter((id) => allowedHospitalIds.has(id));
      if (!filteredHospIds.length) {
        return res.json({ count: 0, doctors: [], suggestedHospitals: [] });
      }

      const docPh = filteredHospIds.map(() => '?').join(',');
      const allDocs = db
        .prepare(
          `SELECT * FROM doctors WHERE hospital_id IN (${docPh}) ORDER BY id ASC`
        )
        .all(...filteredHospIds);

      const matchingDocs = matchTerms.length
        ? allDocs.filter((d) => {
            const sp = (d.specialty || '').toLowerCase();
            const dept = (d.department || '').toLowerCase();
            return matchTerms.some(
              (term) =>
                sp === term ||
                sp.includes(term) ||
                term.includes(sp) ||
                dept.includes(term)
            );
          })
        : allDocs;

      const hydratedDocs = hydrateDoctors(db, matchingDocs, istNow, targetDay);
      const hospById = new Map(hospitalsInRadius.map((h) => [h.id, h]));

      let results = hydratedDocs
        .filter((doc) => {
          if (targetDay !== null && doc.timings.length > 0) {
            const hasDay = doc.timings.some((t) => Number(t.day_of_week) === targetDay);
            if (!hasDay) return false;
          }
          if (timeWindow === 'now') {
            return doc.listed_available_now;
          }
          if (timeWindow) {
            const relevantSlots =
              targetDay !== null ? doc.today_timings : doc.timings;
            return relevantSlots.some((slot) => matchesTimeWindow(slot, timeWindow));
          }
          return true;
        })
        .map((doc) => {
          const hosp = hospById.get(doc.hospital_id);
          return {
            ...doc,
            hospital: {
              id: hosp.id,
              name: hosp.name,
              type: hosp.type,
              area: hosp.area,
              address: hosp.address,
              lat: hosp.lat,
              lng: hosp.lng,
              phone: hosp.phone,
              distance_km: hosp.distance_km,
              source_url: hosp.source_url,
              verified_on: hosp.verified_on,
              data_quality: hosp.data_quality,
            },
          };
        });

      results.sort((a, b) => a.hospital.distance_km - b.hospital.distance_km);

      let suggestedHospitals = [];
      if (results.length === 0 && specialtyQuery) {
        const suggestRadius = Math.max(radiusKm, 25);
        const sLatDelta = suggestRadius / 110.574;
        const sLngDelta = suggestRadius / (111.32 * Math.cos((userLat * Math.PI) / 180));
        const sSql = [
          'SELECT * FROM hospitals WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?',
        ];
        const sParams = [
          userLat - sLatDelta,
          userLat + sLatDelta,
          userLng - sLngDelta,
          userLng + sLngDelta,
        ];
        if (hospType) {
          sSql.push('AND type = ?');
          sParams.push(hospType);
        }
        const candHospitals = db
          .prepare(sSql.join(' '))
          .all(...sParams)
          .map((h) => ({
            ...h,
            distance_km: haversineDistanceKm(userLat, userLng, h.lat, h.lng),
          }))
          .filter((h) => h.distance_km <= suggestRadius)
          .sort((a, b) => a.distance_km - b.distance_km);

        if (candHospitals.length > 0) {
          const cIds = candHospitals.map((h) => h.id);
          const cPh = cIds.map(() => '?').join(',');
          const docDepts = db
            .prepare(`SELECT hospital_id, specialty, department FROM doctors WHERE hospital_id IN (${cPh})`)
            .all(...cIds);
          const svcNotes = db
            .prepare(`SELECT hospital_id, category, notes FROM services WHERE hospital_id IN (${cPh}) AND available = 1`)
            .all(...cIds);

          suggestedHospitals = candHospitals
            .filter((h) => {
              const nameMatch = matchTerms.some((term) =>
                (h.name || '').toLowerCase().includes(term)
              );
              const docMatch = docDepts.some(
                (d) =>
                  d.hospital_id === h.id &&
                  matchTerms.some(
                    (term) =>
                      (d.specialty || '').toLowerCase().includes(term) ||
                      (d.department || '').toLowerCase().includes(term)
                  )
              );
              const svcMatch = svcNotes.some(
                (s) =>
                  s.hospital_id === h.id &&
                  matchTerms.some(
                    (term) =>
                      (s.notes || '').toLowerCase().includes(term) ||
                      (s.category || '').toLowerCase().includes(term)
                  )
              );
              return nameMatch || docMatch || svcMatch;
            })
            .slice(0, 5)
            .map((h) => ({
              id: h.id,
              name: h.name,
              type: h.type,
              area: h.area,
              phone: h.phone,
              lat: h.lat,
              lng: h.lng,
              distance_km: h.distance_km,
              source_url: h.source_url,
              verified_on: h.verified_on,
            }));
        }
      }

      res.json({
        query: {
          specialty: specialtyQuery || null,
          lat: userLat,
          lng: userLng,
          radius: radiusKm,
          day: req.query.day || 'any',
          time: timeWindow || 'any',
        },
        count: results.length,
        doctors: results,
        suggestedHospitals,
      });
    }
  );

  // GET /api/hospitals/:id/doctors
  router.get(
    '/hospitals/:id/doctors',
    [param('id').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const hospital = db
        .prepare('SELECT id, name FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!hospital) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const docs = db
        .prepare('SELECT * FROM doctors WHERE hospital_id = ? ORDER BY department ASC, name ASC')
        .all(hospitalId);

      const hydrated = hydrateDoctors(db, docs);
      res.json({
        hospital_id: hospitalId,
        hospital_name: hospital.name,
        count: hydrated.length,
        doctors: hydrated,
      });
    }
  );

  return router;
}

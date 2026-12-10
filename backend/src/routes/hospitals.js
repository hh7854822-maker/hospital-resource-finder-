import express from 'express';
import { query, param } from 'express-validator';
import { config } from '../config.js';
import {
  RESOURCE_CATEGORIES,
  ACCESSIBILITY_FEATURES,
} from '../db.js';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import {
  haversineDistanceKm,
  isHospitalOpenNow,
  isStaleTimestamp,
} from '../utils/haversine.js';

/**
 * Helper to fetch full hydrated hospital details for one or many hospital IDs.
 */
export function hydrateHospitals(db, hospitalRows) {
  if (!hospitalRows.length) return [];

  const ids = hospitalRows.map((h) => h.id);
  const placeholders = ids.map(() => '?').join(',');

  const servicesRows = db
    .prepare(`SELECT * FROM services WHERE hospital_id IN (${placeholders})`)
    .all(...ids);

  const bloodRows = db
    .prepare(`SELECT * FROM blood_stock WHERE hospital_id IN (${placeholders})`)
    .all(...ids);

  const accessRows = db
    .prepare(`SELECT * FROM accessibility WHERE hospital_id IN (${placeholders})`)
    .all(...ids);

  const doctorCountRows = db
    .prepare(
      `SELECT hospital_id, COUNT(*) AS doctor_count
       FROM doctors
       WHERE hospital_id IN (${placeholders})
       GROUP BY hospital_id`
    )
    .all(...ids);

  const ratingRows = db
    .prepare(
      `SELECT hospital_id,
              ROUND(AVG(rating), 2) AS avg_rating,
              COUNT(*) AS review_count
       FROM reviews
       WHERE hidden = 0 AND hospital_id IN (${placeholders})
       GROUP BY hospital_id`
    )
    .all(...ids);

  const servicesByHosp = new Map();
  for (const row of servicesRows) {
    if (!servicesByHosp.has(row.hospital_id)) servicesByHosp.set(row.hospital_id, []);
    servicesByHosp.get(row.hospital_id).push({
      id: row.id,
      category: row.category,
      available: row.available === null ? null : Boolean(row.available),
      total: row.total ?? null,
      free: row.free ?? null,
      notes: row.notes || '',
      updated_at: row.updated_at || null,
      source_url: row.source_url || null,
      verified_on: row.verified_on || null,
      data_quality: row.data_quality || 'partial',
      data_source: row.data_source || 'official_website',
      is_stale:
        row.data_source === 'hospital admin' && row.updated_at
          ? isStaleTimestamp(row.updated_at)
          : false,
    });
  }

  const bloodByHosp = new Map();
  for (const row of bloodRows) {
    if (!bloodByHosp.has(row.hospital_id)) bloodByHosp.set(row.hospital_id, []);
    bloodByHosp.get(row.hospital_id).push({
      blood_group: row.blood_group,
      units: row.units ?? null,
      updated_at: row.updated_at || null,
      source_url: row.source_url || null,
      verified_on: row.verified_on || null,
    });
  }

  const accessByHosp = new Map();
  for (const row of accessRows) {
    if (!accessByHosp.has(row.hospital_id)) accessByHosp.set(row.hospital_id, {});
    accessByHosp.get(row.hospital_id)[row.feature] =
      row.available === null ? null : Boolean(row.available);
  }

  const docCountByHosp = new Map();
  for (const row of doctorCountRows) {
    docCountByHosp.set(row.hospital_id, row.doctor_count ?? 0);
  }

  const ratingByHosp = new Map();
  for (const row of ratingRows) {
    ratingByHosp.set(row.hospital_id, {
      avg_rating: row.avg_rating ?? 0,
      review_count: row.review_count ?? 0,
    });
  }

  return hospitalRows.map((h) => {
    let openingHours = {};
    try {
      openingHours = JSON.parse(h.opening_hours_json || '{}');
    } catch {
      openingHours = {};
    }
    const ratings = ratingByHosp.get(h.id) || { avg_rating: 0, review_count: 0 };
    const services = servicesByHosp.get(h.id) || [];
    const latestServiceUpdate = services.reduce((latest, s) => {
      if (!s.updated_at) return latest;
      return !latest || s.updated_at > latest ? s.updated_at : latest;
    }, h.status_updated_at || null);

    return {
      id: h.id,
      name: h.name,
      type: h.type,
      address: h.address,
      area: h.area,
      city: h.city,
      lat: h.lat,
      lng: h.lng,
      phone: h.phone ?? null,
      email: h.email ?? null,
      website: h.website ?? null,
      open_24x7: h.open_24x7 === null ? null : Boolean(h.open_24x7),
      open_now: isHospitalOpenNow(h),
      opening_hours: openingHours,
      status: h.status ?? null,
      status_updated_at: h.status_updated_at ?? null,
      last_updated: latestServiceUpdate || h.verified_on,
      is_stale:
        h.data_source === 'hospital admin' && h.status_updated_at
          ? isStaleTimestamp(h.status_updated_at)
          : false,
      source_url: h.source_url,
      verified_on: h.verified_on,
      data_quality: h.data_quality,
      data_source: h.data_source,
      distance_km: h.distance_km ?? null,
      doctor_count: docCountByHosp.get(h.id) || 0,
      avg_rating: ratings.avg_rating,
      review_count: ratings.review_count,
      services,
      blood_stock: bloodByHosp.get(h.id) || [],
      accessibility: accessByHosp.get(h.id) || {},
    };
  });
}

/**
 * Creates public hospital query routes.
 * @param {import('better-sqlite3').Database} db
 */
export function createHospitalsRouter(db) {
  const router = express.Router();

  // GET /api/hospitals
  router.get(
    '/',
    [
      query('lat').optional().isFloat({ min: -90, max: 90 }),
      query('lng').optional().isFloat({ min: -180, max: 180 }),
      query('radius').optional().isFloat({ min: 1, max: 100 }),
      query('emergency').optional().isIn(['true', 'false', '1', '0']),
      query('open_now').optional().isIn(['true', 'false', '1', '0']),
      query('open_24x7').optional().isIn(['true', 'false', '1', '0']),
      query('type').optional().isIn(['all', 'government', 'private', 'trust']),
      query('sort').optional().isIn(['nearest', 'updated', 'rating']),
      query('q').optional().isString().trim().isLength({ max: 120 }),
    ],
    handleValidation,
    (req, res) => {
      const userLat =
        req.query.lat !== undefined ? Number(req.query.lat) : config.defaultCityLat;
      const userLng =
        req.query.lng !== undefined ? Number(req.query.lng) : config.defaultCityLng;
      const radiusKm =
        req.query.radius !== undefined ? Number(req.query.radius) : 25;

      const requestedServices = req.query.services
        ? String(req.query.services)
            .split(',')
            .map((s) => s.trim())
            .filter((s) => RESOURCE_CATEGORIES.includes(s))
        : [];

      const requestedAccess = req.query.accessibility
        ? String(req.query.accessibility)
            .split(',')
            .map((s) => s.trim())
            .filter((s) => ACCESSIBILITY_FEATURES.includes(s))
        : [];

      const emergencyOnly =
        req.query.emergency === 'true' || req.query.emergency === '1';
      const openNowOnly =
        req.query.open_now === 'true' || req.query.open_now === '1';
      const open24x7Only =
        req.query.open_24x7 === 'true' || req.query.open_24x7 === '1';
      const hospType =
        req.query.type && req.query.type !== 'all' ? req.query.type : null;
      const searchText = (req.query.q || '').trim().toLowerCase();
      const sortMode = emergencyOnly ? 'nearest' : req.query.sort || 'nearest';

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

      if (open24x7Only) {
        sqlParts.push('AND open_24x7 = 1');
      }
      if (hospType) {
        sqlParts.push('AND type = ?');
        params.push(hospType);
      }
      if (emergencyOnly) {
        sqlParts.push("AND (status IS NULL OR status != 'Closed')");
      }
      if (searchText) {
        sqlParts.push(
          'AND (LOWER(name) LIKE ? OR LOWER(area) LIKE ? OR LOWER(address) LIKE ?)'
        );
        const like = `%${searchText}%`;
        params.push(like, like, like);
      }

      const rawHospitals = db.prepare(sqlParts.join(' ')).all(...params);

      const withinRadius = rawHospitals
        .map((h) => ({
          ...h,
          distance_km: haversineDistanceKm(userLat, userLng, h.lat, h.lng),
        }))
        .filter((h) => h.distance_km <= radiusKm);

      let hydrated = hydrateHospitals(db, withinRadius);

      if (openNowOnly) {
        hydrated = hydrated.filter((h) => h.open_now === true);
      }

      if (emergencyOnly) {
        hydrated = hydrated.filter((h) => {
          const ed = h.services.find((s) => s.category === 'Emergency Department');
          return ed && ed.available === true && h.status !== 'Closed';
        });
      }

      if (requestedServices.length > 0) {
        hydrated = hydrated.filter((h) =>
          requestedServices.every((cat) => {
            const svc = h.services.find((s) => s.category === cat);
            return svc && svc.available === true;
          })
        );
      }

      if (requestedAccess.length > 0) {
        hydrated = hydrated.filter((h) =>
          requestedAccess.every((feat) => h.accessibility[feat] === true)
        );
      }

      hydrated.sort((a, b) => {
        if (sortMode === 'updated') {
          return String(b.last_updated || '').localeCompare(String(a.last_updated || ''));
        }
        if (sortMode === 'rating') {
          if (b.avg_rating !== a.avg_rating) return b.avg_rating - a.avg_rating;
          return a.distance_km - b.distance_km;
        }
        return a.distance_km - b.distance_km;
      });

      res.json({
        query: {
          lat: userLat,
          lng: userLng,
          radius: radiusKm,
          emergency: emergencyOnly,
          sort: sortMode,
        },
        count: hydrated.length,
        hospitals: hydrated,
      });
    }
  );

  // GET /api/hospitals/:id
  router.get(
    '/:id',
    [param('id').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(id);
      if (!row) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      if (req.query.lat !== undefined && req.query.lng !== undefined) {
        const lat = Number(req.query.lat);
        const lng = Number(req.query.lng);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          row.distance_km = haversineDistanceKm(lat, lng, row.lat, row.lng);
        }
      }

      const [hospital] = hydrateHospitals(db, [row]);
      res.json({ hospital });
    }
  );

  return router;
}

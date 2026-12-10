import express from 'express';
import { body, param } from 'express-validator';
import {
  ACCESSIBILITY_FEATURES,
  BLOOD_GROUPS,
  HOSPITAL_STATUSES,
  HOSPITAL_TYPES,
  RESOURCE_CATEGORIES,
} from '../db.js';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import {
  authenticate,
  requireHospitalAccess,
  requireRole,
} from '../middleware/auth.js';
import { hydrateHospitals } from './hospitals.js';
import { hydrateDoctors } from './doctors.js';
import { writeAuditLog } from './status.js';

/**
 * Creates admin dashboard, doctor management, and moderation routes.
 * Every admin edit writes to audit_log and sets data_quality='verified', verified_on=today, data_source='hospital admin'.
 * @param {import('better-sqlite3').Database} db
 */
export function createAdminRouter(db) {
  const router = express.Router();

  router.use(authenticate);

  // GET /api/admin/me
  router.get('/me', (req, res) => {
    let hospitals = [];
    if (req.user.role === 'super_admin') {
      const rows = db.prepare('SELECT * FROM hospitals ORDER BY id ASC').all();
      hospitals = hydrateHospitals(db, rows);
    } else if (req.user.hospital_id) {
      const row = db
        .prepare('SELECT * FROM hospitals WHERE id = ?')
        .get(req.user.hospital_id);
      if (row) {
        hospitals = hydrateHospitals(db, [row]);
      }
    }

    res.json({
      user: req.user,
      hospitals,
    });
  });

  // PUT /api/admin/hospitals/:id - Edit hospital profile and accessibility
  router.put(
    '/hospitals/:id',
    requireHospitalAccess,
    [
      param('id').isInt({ min: 1 }),
      body('name').optional().isString().trim().isLength({ min: 2, max: 160 }),
      body('type').optional().isIn(HOSPITAL_TYPES),
      body('address').optional().isString().trim().isLength({ min: 4, max: 300 }),
      body('area').optional().isString().trim().isLength({ min: 2, max: 100 }),
      body('city').optional().isString().trim().isLength({ min: 2, max: 80 }),
      body('lat').optional().isFloat({ min: -90, max: 90 }),
      body('lng').optional().isFloat({ min: -180, max: 180 }),
      body('phone').optional({ values: 'null' }).isString().trim().isLength({ min: 5, max: 40 }),
      body('email').optional({ values: 'falsy' }).isEmail(),
      body('website').optional({ values: 'falsy' }).isString().trim().isLength({ max: 200 }),
      body('open_24x7').optional({ values: 'null' }).isBoolean(),
      body('opening_hours').optional().isObject(),
      body('accessibility').optional().isObject(),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const existing = db
        .prepare('SELECT * FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const b = req.body;
      const today = new Date().toISOString().slice(0, 10);
      const updatedFields = {
        name: b.name ?? existing.name,
        type: b.type ?? existing.type,
        address: b.address ?? existing.address,
        area: b.area ?? existing.area,
        city: b.city ?? existing.city,
        lat: b.lat !== undefined ? Number(b.lat) : existing.lat,
        lng: b.lng !== undefined ? Number(b.lng) : existing.lng,
        phone: b.phone !== undefined ? b.phone : existing.phone,
        email: b.email !== undefined ? b.email : existing.email,
        website: b.website !== undefined ? b.website : existing.website,
        open_24x7:
          b.open_24x7 !== undefined
            ? b.open_24x7 === null
              ? null
              : b.open_24x7
              ? 1
              : 0
            : existing.open_24x7,
        opening_hours_json: b.opening_hours
          ? JSON.stringify(b.opening_hours)
          : existing.opening_hours_json,
      };

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE hospitals
           SET name = ?, type = ?, address = ?, area = ?, city = ?,
               lat = ?, lng = ?, phone = ?, email = ?, website = ?,
               open_24x7 = ?, opening_hours_json = ?,
               verified_on = ?, data_quality = 'verified', data_source = 'hospital admin'
           WHERE id = ?`
        ).run(
          updatedFields.name,
          updatedFields.type,
          updatedFields.address,
          updatedFields.area,
          updatedFields.city,
          updatedFields.lat,
          updatedFields.lng,
          updatedFields.phone,
          updatedFields.email,
          updatedFields.website,
          updatedFields.open_24x7,
          updatedFields.opening_hours_json,
          today,
          hospitalId
        );

        if (b.accessibility && typeof b.accessibility === 'object') {
          const upsertAcc = db.prepare(
            `INSERT INTO accessibility (hospital_id, feature, available)
             VALUES (?, ?, ?)
             ON CONFLICT(hospital_id, feature)
             DO UPDATE SET available = excluded.available`
          );
          for (const feat of ACCESSIBILITY_FEATURES) {
            if (b.accessibility[feat] !== undefined) {
              const val = b.accessibility[feat] === null ? null : b.accessibility[feat] ? 1 : 0;
              upsertAcc.run(hospitalId, feat, val);
            }
          }
        }

        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId,
          action: 'UPDATE_HOSPITAL_PROFILE',
          details: { fields: Object.keys(b), data_source: 'hospital admin' },
        });
      });

      tx();

      const updatedRow = db
        .prepare('SELECT * FROM hospitals WHERE id = ?')
        .get(hospitalId);
      const [hospital] = hydrateHospitals(db, [updatedRow]);
      res.json({ hospital });
    }
  );

  // PUT /api/admin/hospitals/:id/services - Update services and blood stock
  router.put(
    '/hospitals/:id/services',
    requireHospitalAccess,
    [
      param('id').isInt({ min: 1 }),
      body('services').optional().isArray(),
      body('services.*.category').optional().isIn(RESOURCE_CATEGORIES),
      body('services.*.available').optional({ values: 'null' }).isBoolean(),
      body('services.*.total').optional({ values: 'null' }).isInt({ min: 0, max: 10000 }),
      body('services.*.free').optional({ values: 'null' }).isInt({ min: 0, max: 10000 }),
      body('services.*.notes').optional().isString().isLength({ max: 300 }),
      body('blood_stock').optional().isArray(),
      body('blood_stock.*.blood_group').optional().isIn(BLOOD_GROUPS),
      body('blood_stock.*.units').optional({ values: 'null' }).isInt({ min: 0, max: 5000 }),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const existing = db
        .prepare('SELECT id, source_url FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const servicesInput = Array.isArray(req.body.services) ? req.body.services : [];
      const bloodInput = Array.isArray(req.body.blood_stock)
        ? req.body.blood_stock
        : [];

      if (servicesInput.length === 0 && bloodInput.length === 0) {
        return next(
          new ApiError(
            400,
            'EMPTY_UPDATE',
            'Provide services or blood_stock array to update'
          )
        );
      }

      for (const svc of servicesInput) {
        if (
          svc.free !== null &&
          svc.free !== undefined &&
          svc.total !== null &&
          svc.total !== undefined &&
          Number(svc.free) > Number(svc.total)
        ) {
          return next(
            new ApiError(
              400,
              'INVALID_COUNTS',
              `Free count cannot exceed total count for ${svc.category}`
            )
          );
        }
      }

      const tx = db.transaction(() => {
        const upsertService = db.prepare(
          `INSERT INTO services (hospital_id, category, available, total, free, notes, updated_at, source_url, verified_on, data_quality, data_source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'hospital admin')
           ON CONFLICT(hospital_id, category)
           DO UPDATE SET
             available = excluded.available,
             total = excluded.total,
             free = excluded.free,
             notes = excluded.notes,
             updated_at = excluded.updated_at,
             verified_on = excluded.verified_on,
             data_quality = 'verified',
             data_source = 'hospital admin'`
        );

        for (const svc of servicesInput) {
          if (!RESOURCE_CATEGORIES.includes(svc.category)) continue;
          const prev = db
            .prepare(
              'SELECT * FROM services WHERE hospital_id = ? AND category = ?'
            )
            .get(hospitalId, svc.category);
          const available =
            svc.available === undefined
              ? prev?.available ?? null
              : svc.available === null
              ? null
              : svc.available
              ? 1
              : 0;
          const total =
            svc.total === undefined
              ? prev?.total ?? null
              : svc.total === null
              ? null
              : Number(svc.total);
          const free =
            svc.free === undefined
              ? prev?.free ?? null
              : svc.free === null
              ? null
              : Number(svc.free);
          const notes = svc.notes !== undefined ? String(svc.notes) : prev?.notes ?? '';
          upsertService.run(
            hospitalId,
            svc.category,
            available,
            total,
            total !== null && free !== null ? Math.min(free, total) : free,
            notes,
            nowIso,
            existing.source_url,
            today
          );
        }

        const upsertBlood = db.prepare(
          `INSERT INTO blood_stock (hospital_id, blood_group, units, updated_at, source_url, verified_on)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(hospital_id, blood_group)
           DO UPDATE SET units = excluded.units, updated_at = excluded.updated_at, verified_on = excluded.verified_on`
        );

        for (const b of bloodInput) {
          if (!BLOOD_GROUPS.includes(b.blood_group)) continue;
          const units = b.units === null || b.units === undefined ? null : Number(b.units);
          upsertBlood.run(hospitalId, b.blood_group, units, nowIso, existing.source_url, today);
        }

        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId,
          action: 'UPDATE_SERVICES',
          details: {
            categories: servicesInput.map((s) => s.category),
            blood_groups_updated: bloodInput.length,
            data_source: 'hospital admin',
          },
        });
      });

      tx();

      const updatedRow = db
        .prepare('SELECT * FROM hospitals WHERE id = ?')
        .get(hospitalId);
      const [hospital] = hydrateHospitals(db, [updatedRow]);
      res.json({ hospital });
    }
  );

  // POST /api/admin/hospitals/:id/doctors - Add doctor + optional timings
  router.post(
    '/hospitals/:id/doctors',
    requireHospitalAccess,
    [
      param('id').isInt({ min: 1 }),
      body('name').isString().trim().isLength({ min: 2, max: 140 }),
      body('specialty').isString().trim().isLength({ min: 2, max: 120 }),
      body('qualification').optional({ values: 'falsy' }).isString().trim().isLength({ max: 160 }),
      body('department').optional({ values: 'falsy' }).isString().trim().isLength({ max: 120 }),
      body('designation').optional({ values: 'falsy' }).isString().trim().isLength({ max: 120 }),
      body('timings').optional().isArray(),
      body('timings.*.day_of_week').optional().isInt({ min: 0, max: 6 }),
      body('timings.*.start_time').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/),
      body('timings.*.end_time').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/),
      body('timings.*.mode').optional().isIn(['OPD', 'online', 'appointment']),
      body('timings.*.notes').optional({ values: 'falsy' }).isString().isLength({ max: 200 }),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const hosp = db.prepare('SELECT id, source_url FROM hospitals WHERE id = ?').get(hospitalId);
      if (!hosp) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const b = req.body;
      const today = new Date().toISOString().slice(0, 10);
      const sourceUrl = b.source_url || hosp.source_url;

      const docId = db.transaction(() => {
        const resDoc = db
          .prepare(
            `INSERT INTO doctors (hospital_id, name, qualification, specialty, department, designation, photo_url, source_url, verified_on, data_quality, data_source)
             VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, 'verified', 'hospital admin')`
          )
          .run(
            hospitalId,
            b.name,
            b.qualification || null,
            b.specialty,
            b.department || b.specialty,
            b.designation || null,
            sourceUrl,
            today
          );
        const newDocId = Number(resDoc.lastInsertRowid);

        if (Array.isArray(b.timings)) {
          const insSlot = db.prepare(
            `INSERT INTO doctor_timings (doctor_id, day_of_week, start_time, end_time, mode, notes, source_url, verified_on)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          );
          for (const slot of b.timings) {
            insSlot.run(
              newDocId,
              Number(slot.day_of_week),
              slot.start_time || null,
              slot.end_time || null,
              slot.mode || 'OPD',
              slot.notes || null,
              sourceUrl,
              today
            );
          }
        }

        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId,
          action: 'CREATE_DOCTOR',
          details: { doctor_id: newDocId, name: b.name, specialty: b.specialty, data_source: 'hospital admin' },
        });
        return newDocId;
      })();

      const docRow = db.prepare('SELECT * FROM doctors WHERE id = ?').get(docId);
      const [doctor] = hydrateDoctors(db, [docRow]);
      res.status(201).json({ doctor });
    }
  );

  // PUT /api/admin/hospitals/:id/doctors/:doctorId - Update doctor & timings
  router.put(
    '/hospitals/:id/doctors/:doctorId',
    requireHospitalAccess,
    [
      param('id').isInt({ min: 1 }),
      param('doctorId').isInt({ min: 1 }),
      body('name').optional().isString().trim().isLength({ min: 2, max: 140 }),
      body('specialty').optional().isString().trim().isLength({ min: 2, max: 120 }),
      body('qualification').optional({ values: 'falsy' }).isString().trim().isLength({ max: 160 }),
      body('department').optional({ values: 'falsy' }).isString().trim().isLength({ max: 120 }),
      body('designation').optional({ values: 'falsy' }).isString().trim().isLength({ max: 120 }),
      body('timings').optional().isArray(),
      body('timings.*.day_of_week').optional().isInt({ min: 0, max: 6 }),
      body('timings.*.start_time').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/),
      body('timings.*.end_time').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/),
      body('timings.*.mode').optional().isIn(['OPD', 'online', 'appointment']),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const doctorId = Number(req.params.doctorId);
      const existing = db
        .prepare('SELECT * FROM doctors WHERE id = ? AND hospital_id = ?')
        .get(doctorId, hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'DOCTOR_NOT_FOUND', 'Doctor not found for this hospital'));
      }

      const b = req.body;
      const today = new Date().toISOString().slice(0, 10);

      db.transaction(() => {
        db.prepare(
          `UPDATE doctors
           SET name = ?, qualification = ?, specialty = ?, department = ?, designation = ?,
               verified_on = ?, data_quality = 'verified', data_source = 'hospital admin'
           WHERE id = ?`
        ).run(
          b.name ?? existing.name,
          b.qualification !== undefined ? b.qualification || null : existing.qualification,
          b.specialty ?? existing.specialty,
          b.department !== undefined ? b.department || null : existing.department,
          b.designation !== undefined ? b.designation || null : existing.designation,
          today,
          doctorId
        );

        if (Array.isArray(b.timings)) {
          db.prepare('DELETE FROM doctor_timings WHERE doctor_id = ?').run(doctorId);
          const insSlot = db.prepare(
            `INSERT INTO doctor_timings (doctor_id, day_of_week, start_time, end_time, mode, notes, source_url, verified_on)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          );
          for (const slot of b.timings) {
            insSlot.run(
              doctorId,
              Number(slot.day_of_week),
              slot.start_time || null,
              slot.end_time || null,
              slot.mode || 'OPD',
              slot.notes || null,
              existing.source_url,
              today
            );
          }
        }

        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId,
          action: 'UPDATE_DOCTOR',
          details: { doctor_id: doctorId, data_source: 'hospital admin' },
        });
      })();

      const updated = db.prepare('SELECT * FROM doctors WHERE id = ?').get(doctorId);
      const [doctor] = hydrateDoctors(db, [updated]);
      res.json({ doctor });
    }
  );

  // DELETE /api/admin/hospitals/:id/doctors/:doctorId
  router.delete(
    '/hospitals/:id/doctors/:doctorId',
    requireHospitalAccess,
    [param('id').isInt({ min: 1 }), param('doctorId').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const doctorId = Number(req.params.doctorId);
      const existing = db
        .prepare('SELECT id, name FROM doctors WHERE id = ? AND hospital_id = ?')
        .get(doctorId, hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'DOCTOR_NOT_FOUND', 'Doctor not found for this hospital'));
      }

      db.transaction(() => {
        db.prepare('DELETE FROM doctors WHERE id = ?').run(doctorId);
        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId,
          action: 'DELETE_DOCTOR',
          details: { doctor_id: doctorId, name: existing.name },
        });
      })();

      res.json({ deleted: true, id: doctorId });
    }
  );

  // POST /api/admin/hospitals (super_admin only)
  router.post(
    '/hospitals',
    requireRole('super_admin'),
    [
      body('name').isString().trim().isLength({ min: 2, max: 160 }),
      body('type').isIn(HOSPITAL_TYPES),
      body('address').isString().trim().isLength({ min: 4, max: 300 }),
      body('area').isString().trim().isLength({ min: 2, max: 100 }),
      body('city').optional().isString().trim().isLength({ min: 2, max: 80 }),
      body('lat').isFloat({ min: -90, max: 90 }),
      body('lng').isFloat({ min: -180, max: 180 }),
      body('phone').optional({ values: 'null' }).isString().trim().isLength({ min: 5, max: 40 }),
      body('source_url').optional().isString().trim(),
      body('open_24x7').optional({ values: 'null' }).isBoolean(),
      body('status').optional({ values: 'null' }).isIn(HOSPITAL_STATUSES),
    ],
    handleValidation,
    (req, res) => {
      const b = req.body;
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const sourceUrl = b.source_url || b.website || 'https://localhost/admin-entry';

      const tx = db.transaction(() => {
        const result = db
          .prepare(
            `INSERT INTO hospitals
             (name, type, address, area, city, lat, lng, phone, email, website, open_24x7, opening_hours_json, status, status_updated_at, source_url, verified_on, data_quality, data_source)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'hospital admin')`
          )
          .run(
            b.name,
            b.type,
            b.address,
            b.area,
            b.city || 'Bengaluru',
            Number(b.lat),
            Number(b.lng),
            b.phone || null,
            b.email || null,
            b.website || null,
            b.open_24x7 === undefined || b.open_24x7 === null ? null : b.open_24x7 ? 1 : 0,
            JSON.stringify(b.opening_hours || {}),
            b.status || null,
            b.status ? nowIso : null,
            sourceUrl,
            today
          );

        const newId = Number(result.lastInsertRowid);

        const insertSvc = db.prepare(
          `INSERT INTO services (hospital_id, category, available, total, free, notes, updated_at, source_url, verified_on, data_quality, data_source)
           VALUES (?, ?, NULL, NULL, NULL, '', NULL, ?, ?, 'partial', 'hospital admin')`
        );
        for (const cat of RESOURCE_CATEGORIES) {
          insertSvc.run(newId, cat, sourceUrl, today);
        }

        const insertBlood = db.prepare(
          `INSERT INTO blood_stock (hospital_id, blood_group, units, updated_at, source_url, verified_on)
           VALUES (?, ?, NULL, NULL, ?, ?)`
        );
        for (const bg of BLOOD_GROUPS) {
          insertBlood.run(newId, bg, sourceUrl, today);
        }

        const insertAcc = db.prepare(
          `INSERT INTO accessibility (hospital_id, feature, available)
           VALUES (?, ?, NULL)`
        );
        for (const feat of ACCESSIBILITY_FEATURES) {
          insertAcc.run(newId, feat);
        }

        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId: newId,
          action: 'CREATE_HOSPITAL',
          details: { name: b.name, area: b.area },
        });

        return newId;
      });

      const createdId = tx();
      const createdRow = db
        .prepare('SELECT * FROM hospitals WHERE id = ?')
        .get(createdId);
      const [hospital] = hydrateHospitals(db, [createdRow]);
      res.status(201).json({ hospital });
    }
  );

  // DELETE /api/admin/hospitals/:id (super_admin only)
  router.delete(
    '/hospitals/:id',
    requireRole('super_admin'),
    [param('id').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const existing = db
        .prepare('SELECT id, name FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const tx = db.transaction(() => {
        writeAuditLog(db, {
          userId: req.user.id,
          hospitalId: null,
          action: 'DELETE_HOSPITAL',
          details: { deleted_hospital_id: hospitalId, name: existing.name },
        });
        db.prepare('DELETE FROM hospitals WHERE id = ?').run(hospitalId);
      });

      tx();
      res.json({ deleted: true, id: hospitalId });
    }
  );

  // GET /api/admin/reviews/reported (super_admin only)
  router.get('/reviews/reported', requireRole('super_admin'), (req, res) => {
    const reviews = db
      .prepare(
        `SELECT r.id, r.hospital_id, h.name AS hospital_name, r.rating, r.comment, r.created_at, r.reported, r.hidden
         FROM reviews r
         JOIN hospitals h ON h.id = r.hospital_id
         WHERE r.reported = 1
         ORDER BY r.created_at DESC`
      )
      .all();
    res.json({ reviews });
  });

  // PATCH /api/admin/reviews/:id/moderate (super_admin only)
  router.patch(
    '/reviews/:id/moderate',
    requireRole('super_admin'),
    [
      param('id').isInt({ min: 1 }),
      body('action').isIn(['hide', 'unhide', 'dismiss']),
    ],
    handleValidation,
    (req, res, next) => {
      const reviewId = Number(req.params.id);
      const review = db
        .prepare('SELECT * FROM reviews WHERE id = ?')
        .get(reviewId);
      if (!review) {
        return next(new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found'));
      }

      const { action } = req.body;
      if (action === 'hide') {
        db.prepare('UPDATE reviews SET hidden = 1, reported = 0 WHERE id = ?').run(
          reviewId
        );
      } else if (action === 'unhide') {
        db.prepare('UPDATE reviews SET hidden = 0 WHERE id = ?').run(reviewId);
      } else {
        db.prepare('UPDATE reviews SET reported = 0 WHERE id = ?').run(reviewId);
      }

      writeAuditLog(db, {
        userId: req.user.id,
        hospitalId: review.hospital_id,
        action: 'MODERATE_REVIEW',
        details: { review_id: reviewId, moderation_action: action },
      });

      res.json({ id: reviewId, action, moderated: true });
    }
  );

  // GET /api/admin/audit
  router.get('/audit', (req, res) => {
    const querySql =
      req.user.role === 'super_admin'
        ? `SELECT a.*, u.email AS user_email, h.name AS hospital_name
           FROM audit_log a
           LEFT JOIN users u ON u.id = a.user_id
           LEFT JOIN hospitals h ON h.id = a.hospital_id
           ORDER BY a.id DESC
           LIMIT 100`
        : `SELECT a.*, u.email AS user_email, h.name AS hospital_name
           FROM audit_log a
           LEFT JOIN users u ON u.id = a.user_id
           LEFT JOIN hospitals h ON h.id = a.hospital_id
           WHERE a.hospital_id = ?
           ORDER BY a.id DESC
           LIMIT 100`;

    const logs =
      req.user.role === 'super_admin'
        ? db.prepare(querySql).all()
        : db.prepare(querySql).all(req.user.hospital_id);

    res.json({ logs });
  });

  return router;
}

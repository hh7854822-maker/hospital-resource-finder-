import express from 'express';
import { body, param } from 'express-validator';
import { HOSPITAL_STATUSES } from '../db.js';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import { authenticate, requireHospitalAccess } from '../middleware/auth.js';

/**
 * Records an admin audit trail entry.
 */
export function writeAuditLog(db, { userId, hospitalId, action, details }) {
  db.prepare(
    `INSERT INTO audit_log (user_id, hospital_id, action, details_json, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    userId,
    hospitalId ?? null,
    action,
    JSON.stringify(details || {}),
    new Date().toISOString()
  );
}

/**
 * Creates hospital status update route.
 * Marks hospital data_quality='verified', verified_on=today, data_source='hospital admin'.
 * @param {import('better-sqlite3').Database} db
 */
export function createStatusRouter(db) {
  const router = express.Router();

  router.put(
    '/hospitals/:id/status',
    authenticate,
    requireHospitalAccess,
    [
      param('id').isInt({ min: 1 }),
      body('status')
        .isIn(HOSPITAL_STATUSES)
        .withMessage(`Status must be one of: ${HOSPITAL_STATUSES.join(', ')}`),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const existing = db
        .prepare('SELECT id, status FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!existing) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const { status } = req.body;

      db.prepare(
        `UPDATE hospitals
         SET status = ?, status_updated_at = ?, verified_on = ?, data_quality = 'verified', data_source = 'hospital admin'
         WHERE id = ?`
      ).run(status, nowIso, today, hospitalId);

      writeAuditLog(db, {
        userId: req.user.id,
        hospitalId,
        action: 'UPDATE_STATUS',
        details: { from: existing.status, to: status, data_source: 'hospital admin' },
      });

      res.json({
        hospital_id: hospitalId,
        status,
        status_updated_at: nowIso,
        verified_on: today,
        data_quality: 'verified',
        data_source: 'hospital admin',
      });
    }
  );

  return router;
}

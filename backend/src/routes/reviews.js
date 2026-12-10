import express from 'express';
import { body, param } from 'express-validator';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import { optionalAuth } from '../middleware/auth.js';
import { reviewLimiter } from '../middleware/rateLimiters.js';

const BLOCKED_WORDS = ['damn', 'shit', 'fuck', 'bitch', 'bastard', 'asshole', 'idiot'];

/**
 * Basic profanity and HTML-tag sanitization for user comments.
 * @param {string} raw
 * @returns {string}
 */
function sanitizeComment(raw) {
  let clean = String(raw || '')
    .replace(/<[^>]*>/g, '')
    .trim();
  for (const word of BLOCKED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    clean = clean.replace(regex, '***');
  }
  return clean;
}

/**
 * Creates review listing, submission, and reporting routes.
 * @param {import('better-sqlite3').Database} db
 */
export function createReviewsRouter(db) {
  const router = express.Router();

  // GET /api/hospitals/:id/reviews
  router.get(
    '/hospitals/:id/reviews',
    [param('id').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const exists = db
        .prepare('SELECT id FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!exists) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const reviews = db
        .prepare(
          `SELECT id, hospital_id, rating, comment, created_at, reported
           FROM reviews
           WHERE hospital_id = ? AND hidden = 0
           ORDER BY created_at DESC, id DESC`
        )
        .all(hospitalId);

      const stats = db
        .prepare(
          `SELECT ROUND(AVG(rating), 2) AS avg_rating, COUNT(*) AS review_count
           FROM reviews
           WHERE hospital_id = ? AND hidden = 0`
        )
        .get(hospitalId);

      res.json({
        hospital_id: hospitalId,
        avg_rating: stats?.avg_rating ?? 0,
        review_count: stats?.review_count ?? 0,
        reviews,
      });
    }
  );

  // POST /api/hospitals/:id/reviews
  router.post(
    '/hospitals/:id/reviews',
    reviewLimiter,
    optionalAuth,
    [
      param('id').isInt({ min: 1 }),
      body('rating')
        .isInt({ min: 1, max: 5 })
        .withMessage('Rating must be an integer between 1 and 5'),
      body('comment')
        .optional()
        .isString()
        .isLength({ max: 600 })
        .withMessage('Comment must be 600 characters or fewer'),
      body('device_token')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 4, max: 128 }),
    ],
    handleValidation,
    (req, res, next) => {
      const hospitalId = Number(req.params.id);
      const hospital = db
        .prepare('SELECT id FROM hospitals WHERE id = ?')
        .get(hospitalId);
      if (!hospital) {
        return next(new ApiError(404, 'HOSPITAL_NOT_FOUND', 'Hospital not found'));
      }

      const userId = req.user?.id ?? null;
      const deviceToken = req.body.device_token
        ? String(req.body.device_token).trim()
        : null;

      if (!userId && !deviceToken) {
        return next(
          new ApiError(
            400,
            'DEVICE_TOKEN_REQUIRED',
            'A device_token or login session is required to post a review'
          )
        );
      }

      const todayUtc = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

      const existing = userId
        ? db
            .prepare(
              `SELECT id FROM reviews
               WHERE hospital_id = ? AND user_id = ? AND substr(created_at, 1, 10) = ?`
            )
            .get(hospitalId, userId, todayUtc)
        : db
            .prepare(
              `SELECT id FROM reviews
               WHERE hospital_id = ? AND device_token = ? AND substr(created_at, 1, 10) = ?`
            )
            .get(hospitalId, deviceToken, todayUtc);

      if (existing) {
        return next(
          new ApiError(
            409,
            'DAILY_REVIEW_LIMIT',
            'You have already submitted a review for this hospital today'
          )
        );
      }

      const cleanComment = sanitizeComment(req.body.comment || '');
      const nowIso = new Date().toISOString();
      const rating = Number(req.body.rating);

      const result = db
        .prepare(
          `INSERT INTO reviews (hospital_id, user_id, device_token, rating, comment, created_at, reported, hidden)
           VALUES (?, ?, ?, ?, ?, ?, 0, 0)`
        )
        .run(hospitalId, userId, deviceToken, rating, cleanComment, nowIso);

      const created = db
        .prepare(
          `SELECT id, hospital_id, rating, comment, created_at, reported
           FROM reviews WHERE id = ?`
        )
        .get(result.lastInsertRowid);

      res.status(201).json({ review: created });
    }
  );

  // POST /api/reviews/:id/report
  router.post(
    '/reviews/:id/report',
    reviewLimiter,
    [param('id').isInt({ min: 1 })],
    handleValidation,
    (req, res, next) => {
      const reviewId = Number(req.params.id);
      const review = db
        .prepare('SELECT id, reported FROM reviews WHERE id = ? AND hidden = 0')
        .get(reviewId);
      if (!review) {
        return next(new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found'));
      }

      db.prepare('UPDATE reviews SET reported = 1 WHERE id = ?').run(reviewId);
      res.json({
        id: reviewId,
        reported: true,
        message: 'Review flagged for moderator attention',
      });
    }
  );

  return router;
}

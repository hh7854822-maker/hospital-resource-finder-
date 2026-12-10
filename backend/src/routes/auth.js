import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body } from 'express-validator';
import { config } from '../config.js';
import { ApiError } from '../middleware/errorHandler.js';
import { handleValidation } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiters.js';

/**
 * Creates authentication routes.
 * @param {import('better-sqlite3').Database} db
 */
export function createAuthRouter(db) {
  const router = express.Router();

  // POST /api/auth/login
  router.post(
    '/login',
    authLimiter,
    [
      body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
      body('password')
        .isString()
        .notEmpty()
        .withMessage('Password is required'),
    ],
    handleValidation,
    (req, res, next) => {
      const { email, password } = req.body;
      const user = db
        .prepare('SELECT id, email, password_hash, role, hospital_id FROM users WHERE LOWER(email) = LOWER(?)')
        .get(email);

      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        return next(
          new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
        );
      }

      const token = jwt.sign(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          hospital_id: user.hospital_id,
        },
        config.jwtSecret,
        { expiresIn: '12h' }
      );

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          hospital_id: user.hospital_id,
        },
      });
    }
  );

  return router;
}

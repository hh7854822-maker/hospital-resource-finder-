import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from './errorHandler.js';

/**
 * Verifies the Bearer JWT and attaches `req.user`.
 */
export function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required'));
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
      hospital_id: decoded.hospital_id ?? null,
    };
    return next();
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token'));
  }
}

/**
 * Optionally extracts `req.user` if a valid Bearer token is present (for review attribution).
 */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      req.user = {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        hospital_id: decoded.hospital_id ?? null,
      };
    } catch {
      // Ignore invalid optional token for anonymous actions
    }
  }
  return next();
}

/**
 * Restricts route access to specified roles.
 * @param  {...string} roles
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
}

/**
 * Ensures a hospital_admin can only modify their own assigned hospital.
 * super_admin can modify any hospital.
 */
export function requireHospitalAccess(req, res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  if (req.user.role === 'super_admin') {
    return next();
  }
  const targetHospitalId = Number(req.params.id);
  if (
    req.user.role === 'hospital_admin' &&
    req.user.hospital_id !== null &&
    Number(req.user.hospital_id) === targetHospitalId
  ) {
    return next();
  }
  return next(
    new ApiError(
      403,
      'FORBIDDEN_HOSPITAL',
      'Hospital admins may only update their own assigned hospital'
    )
  );
}

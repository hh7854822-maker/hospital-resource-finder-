import { validationResult } from 'express-validator';
import { ApiError } from './errorHandler.js';

/**
 * Runs express-validator checks and throws a formatted 400 ApiError on failure.
 */
export function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        'One or more input fields are invalid',
        result.array().map((e) => ({
          field: e.path,
          message: e.msg,
        }))
      )
    );
  }
  return next();
}

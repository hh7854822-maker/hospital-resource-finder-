import rateLimit from 'express-rate-limit';

const isTest = () => process.env.NODE_ENV === 'test';

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  skip: isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a moment and try again.',
    },
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skip: isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'AUTH_RATE_LIMITED',
      message: 'Too many login attempts. Please wait 15 minutes.',
    },
  },
});

export const reviewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  skip: isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'REVIEW_RATE_LIMITED',
      message: 'Too many review actions. Please slow down.',
    },
  },
});

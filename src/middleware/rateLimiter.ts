import rateLimit from 'express-rate-limit';

export const createRateLimit = (windowMs: number, max: number) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      error: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// Default rate limit: 100 requests per hour
export const defaultRateLimit = createRateLimit(60 * 60 * 1000, 100);

// Auth rate limit: 5 requests per 15 minutes
export const authRateLimit = createRateLimit(15 * 60 * 1000, 5);
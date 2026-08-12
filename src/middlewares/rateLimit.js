import rateLimit from 'express-rate-limit';

/**
 * Rate limiting middleware for OTP endpoints.
 * Restricts client IP to a maximum of 3 requests per 5 minutes.
 */
export const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 3, // Limit each IP to 3 requests per windowMs
  message: {
    success: false,
    message: 'Too many OTP requests. Please try again after 5 minutes.'
  },
  standardHeaders: true, // Return rate limit info in standard `RateLimit-*` headers
  legacyHeaders: false, // Disable the deprecated `X-RateLimit-*` headers
});

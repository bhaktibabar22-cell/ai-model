import rateLimit from "express-rate-limit";

const requestLimit = Number.parseInt(process.env.MAX_REQUESTS ?? "10", 10);
const windowMs = Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? "600000", 10);

export const chatRateLimiter = rateLimit({
  windowMs,
  limit: Number.isFinite(requestLimit) && requestLimit > 0 ? requestLimit : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many requests. Please wait a little before trying again."
  }
});

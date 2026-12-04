/**
 * Create an in-memory fixed-window rate limiter middleware.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 30,
  message = "Too many requests. Please try again later.",
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || "unknown"}:${req.baseUrl}`;
    const record = hits.get(key);

    if (!record || record.resetAt <= now) {
      // Periodically prune stale entries so memory stays bounded
      if (hits.size > 1000) {
        for (const [entryKey, entry] of hits.entries()) {
          if (entry.resetAt <= now) {
            hits.delete(entryKey);
          }
        }
      }

      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= max) {
      const retryAfterSeconds = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(Math.max(retryAfterSeconds, 1)));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    record.count += 1;
    return next();
  };
};

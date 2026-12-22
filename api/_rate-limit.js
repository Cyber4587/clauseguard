/**
 * ClauseGuard — In-Memory Sliding-Window Rate Limiter (Per-Instance Serverless Protection)
 */

const buckets = new Map();

export function getClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req?.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(req, { limit = 30, windowMs = 60_000, keyPrefix = 'api' } = {}) {
  const now = Date.now();
  const key = `${keyPrefix}:${getClientIp(req)}`;
  const cutoff = now - windowMs;
  const timestamps = (buckets.get(key) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, timestamps);
    return { ok: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  if (buckets.size > 2000) {
    for (const [k, list] of buckets.entries()) {
      if (!list.some((ts) => ts > cutoff)) buckets.delete(k);
    }
  }
  return { ok: true, remaining: Math.max(0, limit - timestamps.length), retryAfterSec: 0 };
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

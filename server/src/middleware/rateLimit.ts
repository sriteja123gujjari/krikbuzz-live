/**
 * Sliding-window in-memory rate limiter.
 * For M5 chat: 5 messages per 10 seconds per user per match.
 * Note in ARCHITECTURE.md: swap with Redis INCR/ZSET sorted sets when scaling horizontally.
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  check(key: string): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const timestamps = (this.hits.get(key) || []).filter((t) => t > cutoff);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0];
      const retryAfterMs = Math.max(100, this.windowMs - (now - oldest));
      this.hits.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);

    // Light periodic cleanup
    if (this.hits.size > 5000) {
      for (const [k, list] of this.hits.entries()) {
        const fresh = list.filter((t) => t > cutoff);
        if (fresh.length === 0) this.hits.delete(k);
        else this.hits.set(k, fresh);
      }
    }

    return {
      allowed: true,
      remaining: this.maxRequests - timestamps.length,
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.hits.clear();
  }
}

export const chatRateLimiter = new SlidingWindowLimiter(5, 10_000);
export const askRateLimiter = new SlidingWindowLimiter(20, 60_000);

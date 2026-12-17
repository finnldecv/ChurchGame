export interface RateLimiter {
  /** True if the key may act now. Spends one token. */
  allow(key: string): boolean;
  /** Drops the key's state, e.g. when a client leaves. */
  forget(key: string): void;
}

interface Options {
  limitPerSecond: number;
  /** Clock in milliseconds. Injected so tests control time. */
  now?: () => number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

/** Token bucket per key. Burst capacity equals one second of allowance. */
export function createRateLimiter({ limitPerSecond, now = Date.now }: Options): RateLimiter {
  const buckets = new Map<string, Bucket>();

  return {
    allow(key) {
      const t = now();
      const bucket = buckets.get(key) ?? { tokens: limitPerSecond, updatedAt: t };
      const elapsedSeconds = Math.max(0, t - bucket.updatedAt) / 1000;
      bucket.tokens = Math.min(limitPerSecond, bucket.tokens + elapsedSeconds * limitPerSecond);
      bucket.updatedAt = t;
      buckets.set(key, bucket);
      if (bucket.tokens < 1) return false;
      bucket.tokens -= 1;
      return true;
    },
    forget(key) {
      buckets.delete(key);
    },
  };
}

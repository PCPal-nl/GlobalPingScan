import { LRUCache } from 'lru-cache';

const rateLimitCache = new LRUCache<string, number>({
  max: 500,
  ttl: 1000 * 60 * 60, // 1 hour in ms
});

export function checkRateLimit(ip: string): boolean {
  const currentCount = rateLimitCache.get(ip) || 0;

  if (currentCount >= 5) {
    return false; // Rate limit exceeded
  }

  rateLimitCache.set(ip, currentCount + 1);
  return true; // OK
}

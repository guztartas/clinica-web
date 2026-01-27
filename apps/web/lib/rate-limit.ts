type RateLimitEntry = {
  count: number;
  firstAttempt: number;
};

const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 8;

const store = new Map<string, RateLimitEntry>();

function getEntry(ip: string) {
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry) {
    return { count: 0, firstAttempt: now };
  }
  if (now - entry.firstAttempt > WINDOW_MS) {
    return { count: 0, firstAttempt: now };
  }
  return entry;
}

export const rateLimiter = {
  check(ip: string) {
    const entry = getEntry(ip);
    return entry.count < MAX_ATTEMPTS;
  },
  recordFailure(ip: string) {
    const entry = getEntry(ip);
    const updated = { count: entry.count + 1, firstAttempt: entry.firstAttempt };
    store.set(ip, updated);
  },
  reset(ip: string) {
    store.delete(ip);
  },
};

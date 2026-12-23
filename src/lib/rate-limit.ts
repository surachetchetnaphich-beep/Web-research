interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_ACCOUNT = 5;
const MAX_ATTEMPTS_PER_IP = 20;

const accountStore = new Map<string, RateLimitRecord>();
const ipStore = new Map<string, RateLimitRecord>();

function pruneStore(store: Map<string, RateLimitRecord>, now: number) {
  if (store.size < 200) return;
  for (const [key, rec] of store.entries()) {
    if (rec.resetAt <= now) {
      store.delete(key);
    }
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function checkLoginRateLimit(
  ip: string,
  email: string
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  pruneStore(accountStore, now);
  pruneStore(ipStore, now);

  const accountKey = `${ip}:${email.toLowerCase()}`;
  const accRec = accountStore.get(accountKey);
  if (accRec && accRec.resetAt > now && accRec.count >= MAX_ATTEMPTS_PER_ACCOUNT) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((accRec.resetAt - now) / 1000)),
    };
  }

  const ipRec = ipStore.get(ip);
  if (ipRec && ipRec.resetAt > now && ipRec.count >= MAX_ATTEMPTS_PER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((ipRec.resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(ip: string, email: string): {
  remainingAttempts: number;
} {
  const now = Date.now();
  const accountKey = `${ip}:${email.toLowerCase()}`;

  const existingAcc = accountStore.get(accountKey);
  const nextAccCount =
    existingAcc && existingAcc.resetAt > now ? existingAcc.count + 1 : 1;
  accountStore.set(accountKey, {
    count: nextAccCount,
    resetAt:
      existingAcc && existingAcc.resetAt > now
        ? existingAcc.resetAt
        : now + WINDOW_MS,
  });

  const existingIp = ipStore.get(ip);
  const nextIpCount =
    existingIp && existingIp.resetAt > now ? existingIp.count + 1 : 1;
  ipStore.set(ip, {
    count: nextIpCount,
    resetAt:
      existingIp && existingIp.resetAt > now
        ? existingIp.resetAt
        : now + WINDOW_MS,
  });

  return {
    remainingAttempts: Math.max(0, MAX_ATTEMPTS_PER_ACCOUNT - nextAccCount),
  };
}

export function clearLoginRateLimit(ip: string, email: string) {
  accountStore.delete(`${ip}:${email.toLowerCase()}`);
}

const AI_BURST_WINDOW_MS = 60 * 1000; // 1 minute
const AI_MAX_REQUESTS_PER_MINUTE = 8;
const aiBurstStore = new Map<string, RateLimitRecord>();

export function checkAiBurstRateLimit(userId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  pruneStore(aiBurstStore, now);

  const rec = aiBurstStore.get(userId);
  if (rec && rec.resetAt > now && rec.count >= AI_MAX_REQUESTS_PER_MINUTE) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)),
    };
  }

  if (!rec || rec.resetAt <= now) {
    aiBurstStore.set(userId, { count: 1, resetAt: now + AI_BURST_WINDOW_MS });
  } else {
    aiBurstStore.set(userId, { count: rec.count + 1, resetAt: rec.resetAt });
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

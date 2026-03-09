type RateLimitCheckResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

type BucketEntry = {
  timestamps: number[];
  lastSeenAt: number;
};

type RateLimitOptions = {
  bucket: string;
  maxRequests: number;
  windowMs: number;
  userId?: string | null;
  ipAddress?: string | null;
};

const buckets = new Map<string, BucketEntry>();

const STALE_BUCKET_TTL_MS = 10 * 60 * 1000;
let lastCleanupAt = 0;

function cleanupBuckets(now: number) {
  if (now - lastCleanupAt < 60_000) {
    return;
  }

  lastCleanupAt = now;

  for (const [key, entry] of buckets.entries()) {
    if (now - entry.lastSeenAt > STALE_BUCKET_TTL_MS) {
      buckets.delete(key);
    }
  }
}

function normaliseIpAddress(ipAddress?: string | null): string | null {
  if (!ipAddress) {
    return null;
  }

  const firstForwardedIp = ipAddress.split(",")[0]?.trim();
  return firstForwardedIp || null;
}

function buildRateLimitKey(options: RateLimitOptions): string {
  const normalisedIp = normaliseIpAddress(options.ipAddress);
  const actor = options.userId?.trim() || normalisedIp || "anonymous";
  return `${options.bucket}:${actor}`;
}

export function getRequestIpAddress(request: Request): string | null {
  return normaliseIpAddress(
    request.headers.get("x-forwarded-for") ??
      request.headers.get("x-real-ip") ??
      request.headers.get("cf-connecting-ip")
  );
}

export function checkRequestRateLimit(options: RateLimitOptions): RateLimitCheckResult {
  const now = Date.now();
  cleanupBuckets(now);

  const key = buildRateLimitKey(options);
  const existing = buckets.get(key);
  const recentTimestamps = (existing?.timestamps ?? []).filter(
    (timestamp) => now - timestamp < options.windowMs
  );

  if (recentTimestamps.length >= options.maxRequests) {
    const oldestRecentTimestamp = recentTimestamps[0] ?? now;
    const retryAfterMs = Math.max(1, options.windowMs - (now - oldestRecentTimestamp));

    buckets.set(key, {
      timestamps: recentTimestamps,
      lastSeenAt: now,
    });

    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recentTimestamps.push(now);
  buckets.set(key, {
    timestamps: recentTimestamps,
    lastSeenAt: now,
  });

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

// Launch-weekend safeguard: this in-memory limiter is intentionally small,
// reversible, and scoped to the highest-cost AI routes only.

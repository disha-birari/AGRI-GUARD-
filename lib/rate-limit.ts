import { NextRequest, NextResponse } from "next/server";

interface Bucket {
  timestamps: number[];
}

// Per-instance sliding-window rate limiter.
// For multi-region serverless production deployments, back this with Upstash Redis.
const buckets = new Map<string, Bucket>();
let lastPrune = Date.now();
const PRUNE_INTERVAL_MS = 60_000;

export function getClientKey(req: NextRequest, scope: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const ip = forwarded?.split(",")[0]?.trim() || realIp?.trim() || "local";
  return `${scope}:${ip}`;
}

function pruneStale(now: number, maxWindowMs: number) {
  if (now - lastPrune < PRUNE_INTERVAL_MS) return;
  lastPrune = now;
  const cutoff = now - maxWindowMs;
  for (const [k, b] of buckets.entries()) {
    const alive = b.timestamps.filter((t) => t > cutoff);
    if (alive.length === 0) buckets.delete(k);
    else b.timestamps = alive;
  }
}

export interface RateLimitOptions {
  scope: string;
  limit: number;
  windowMs?: number;
}

/**
 * Checks a sliding-window rate limit for the caller IP and scope.
 * Returns a 429 NextResponse when exceeded, or null when allowed.
 */
export function enforceRateLimit(
  req: NextRequest,
  opts: RateLimitOptions
): NextResponse | null {
  const windowMs = opts.windowMs ?? 60_000;
  const now = Date.now();
  pruneStale(now, Math.max(windowMs, 5 * 60_000));

  const key = getClientKey(req, opts.scope);
  const existing = buckets.get(key) || { timestamps: [] };
  const cutoff = now - windowMs;
  const recent = existing.timestamps.filter((t) => t > cutoff);

  if (recent.length >= opts.limit) {
    const oldestInWindow = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    return NextResponse.json(
      {
        error: `Too many requests to ${opts.scope}. Please retry in ${retryAfterSec}s.`,
        retryAfterSeconds: retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Limit": String(opts.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil((oldestInWindow + windowMs) / 1000)),
        },
      }
    );
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });
  return null;
}

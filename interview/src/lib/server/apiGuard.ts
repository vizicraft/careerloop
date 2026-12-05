import "server-only";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function clientKey(req: Request, scope: string): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const ip = fwd || realIp || "local";
  return `${scope}:${ip}`;
}

export function guardAntiScrape(
  req: Request,
  options: { scope: string; maxPerMinute: number },
): Response | null {
  // Block obvious cross-site scripted requests when browser fetch metadata is present
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite === "cross-site") {
    return Response.json({ error: "Cross-site access denied" }, { status: 403 });
  }

  const key = clientKey(req, options.scope);
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now > existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return null;
  }

  if (existing.count >= options.maxPerMinute) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return Response.json(
      { error: "Rate limit exceeded. Please slow down." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  existing.count += 1;
  return null;
}

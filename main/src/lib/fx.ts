import { config } from "./config";

let cachedFxRate = { rate: config.usdToInrRate, fetchedAt: 0 };

export async function getUsdToInrRate(): Promise<number> {
  const now = Date.now();
  if (cachedFxRate.fetchedAt && now - cachedFxRate.fetchedAt < 60 * 60 * 1000) {
    return cachedFxRate.rate;
  }
  try {
    const resp = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(3000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { rates?: { INR?: number } };
      const liveRate = Number(data?.rates?.INR);
      if (Number.isFinite(liveRate) && liveRate > 50 && liveRate < 200) {
        cachedFxRate = { rate: Number(liveRate.toFixed(2)), fetchedAt: now };
        return cachedFxRate.rate;
      }
    }
  } catch {
    /* fallback */
  }
  return config.usdToInrRate;
}

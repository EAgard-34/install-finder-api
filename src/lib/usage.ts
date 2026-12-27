import { env } from "../config/env";
import { prisma } from "./prisma";

/**
 * Counts paid look-ups per calendar month. Google's free allowance starts again on the
 * 1st at midnight Pacific time, so months are counted in that time zone.
 */
export type Meter = "google" | "google_place" | "claude";
const ZONE = "America/Los_Angeles";

export const monthKey = (d = new Date()) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit" }).formatToParts(d);
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}`;
};

/** The moment the next month starts in Pacific time */
export function resetsAt(d = new Date()): Date {
  const [y, m] = monthKey(d).split("-").map(Number);
  const firstUtc = Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1);
  // Midnight there is 7 or 8 hours after midnight UTC
  for (const h of [7, 8]) {
    const at = new Date(firstUtc + h * 3_600_000);
    if (new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", hourCycle: "h23" }).format(at) === "00") return at;
  }
  return new Date(firstUtc + 8 * 3_600_000);
}

export async function countUse(meter: Meter, n = 1): Promise<void> {
  const key = { meter, month: monthKey() };
  await prisma.apiUsage.upsert({ where: { meter_month: key }, update: { count: { increment: n } }, create: { ...key, count: n } });
}
export const used = async (meter: Meter) => (await prisma.apiUsage.findUnique({ where: { meter_month: { meter, month: monthKey() } } }))?.count ?? 0;

export async function usageView() {
  const [google, claude, first] = await Promise.all([used("google"), used("claude"), prisma.apiUsage.findFirst({ where: { meter: "google" }, orderBy: { createdAt: "asc" } })]);
  const limit = env.GOOGLE_FREE_SEARCHES;
  return {
    google: { used: google, limit, remaining: Math.max(0, limit - google), over: Math.max(0, google - limit), resetsAt: resetsAt(), countingSince: first?.createdAt ?? null },
    claude: { used: claude, on: Boolean(env.ANTHROPIC_API_KEY) },
  };
}

import { prisma } from "../../lib/prisma";
import { locate } from "../../lib/google";
import { countryByCode } from "../../validation/countries";
import { SECURITY_SEGMENTS } from "../../validation/targets";

/** Every security company gets the distributor nearest to its address, in its own country. */

type Point = { lat: number | null; lng: number | null };
export function km(a: Point, b: Point): number | null {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return null;
  const rad = (v: number) => (v * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const same = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

type Dist = Point & { id: string; area: string | null };
/** Nearest by distance; without coordinates, the one in the same town; null when it can't be told */
export function nearest(company: Point & { area: string | null }, dists: Dist[]): string | null {
  if (dists.length === 1) return dists[0].id;
  let best: { id: string; d: number } | null = null;
  for (const x of dists) {
    const d = km(company, x);
    if (d !== null && (!best || d < best.d)) best = { id: x.id, d };
  }
  return best?.id ?? dists.find((x) => same(x.area, company.area))?.id ?? null;
}

const security = { deletedAt: null, segment: { in: [...SECURITY_SEGMENTS] } };

/** Quick: uses the coordinates already known */
export async function assignCountry(country: string): Promise<void> {
  const [dists, companies] = await Promise.all([
    prisma.distributor.findMany({ where: { country, deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, area: true, lat: true, lng: true } }),
    prisma.installer.findMany({ where: { country, ...security }, select: { id: true, area: true, lat: true, lng: true, distributorId: true, distributorLocked: true } }),
  ]);
  const alive = new Set(dists.map((d) => d.id));
  const moves = new Map<string | null, string[]>();
  for (const c of companies) {
    if (c.distributorLocked && c.distributorId && alive.has(c.distributorId)) continue;
    const to = nearest(c, dists);
    if (to !== c.distributorId || c.distributorLocked) moves.set(to, [...(moves.get(to) ?? []), c.id]);
  }
  for (const [distributorId, ids] of moves) await prisma.installer.updateMany({ where: { id: { in: ids } }, data: { distributorId, distributorLocked: false } });
}

export const placeQuery = (parts: (string | null)[], country: string) => {
  const p = parts.filter((v): v is string => !!v?.trim()).map((v) => v.trim());
  return p.length ? `${p.join(", ")}, ${countryByCode(country)!.name.en}`.slice(0, 400) : null;
};

/** Looks up addresses that are new or have changed. Up to `max` per run. */
async function locateCountry(country: string, max = 300): Promise<void> {
  const dists = await prisma.distributor.findMany({ where: { country, deletedAt: null } });
  if (dists.length === 0) return; // nobody to assign to yet
  let left = max;
  const look = async (row: { geoKey: string | null }, key: string | null, save: (d: { geoKey: string | null; lat: number | null; lng: number | null }) => Promise<unknown>) => {
    if (key === row.geoKey || left <= 0) return;
    if (!key) return void (await save({ geoKey: null, lat: null, lng: null }));
    left--;
    const at = await locate(key, country);
    await save({ geoKey: key, lat: at?.lat ?? null, lng: at?.lng ?? null });
  };
  // Without an address, Google usually knows a distributor by its name
  for (const d of dists) await look(d, placeQuery(d.address || d.area ? [d.address, d.area] : [d.name], country), (data) => prisma.distributor.update({ where: { id: d.id }, data }));
  if (dists.length === 1) return; // the only one serves everybody: no need to look up companies
  const companies = await prisma.installer.findMany({ where: { country, ...security }, select: { id: true, address: true, area: true, geoKey: true, lat: true } });
  for (const c of companies) await look(c, placeQuery(c.address ? [c.address] : [c.area], country), (data) => prisma.installer.update({ where: { id: c.id }, data }));
}

const waiting = new Set<string>();
let running = false;
/** In the background, one country at a time */
export function matchLater(countries: Iterable<string>): void {
  for (const c of countries) waiting.add(c);
  if (running) return;
  running = true;
  void (async () => {
    try {
      for (let c = [...waiting][0]; c; c = [...waiting][0]) {
        waiting.delete(c);
        try {
          await locateCountry(c);
        } catch (e) {
          console.error("Address look-up:", c, e instanceof Error ? e.message : e);
        }
        await assignCountry(c).catch((e) => console.error("Distributor match:", c, e));
      }
    } finally {
      running = false;
    }
  })();
}

/** At start-up: countries that have a distributor */
export async function matchAll(): Promise<void> {
  const rows = await prisma.distributor.findMany({ where: { deletedAt: null }, distinct: ["country"], select: { country: true } });
  matchLater(rows.map((r) => r.country));
}
/** For tests */
export const matchIdle = async () => {
  while (running || waiting.size) await new Promise((r) => setTimeout(r, 20));
};

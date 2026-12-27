import { countryByCode } from "../../validation/countries";
import { cleanText } from "./tenderText";
import type { TenderHit } from "./TenderService";

/**
 * Official tender lists read straight from their public pages (free). Each one returns every open
 * notice; the caller decides what matches. If a site changes its layout, that source reports a failure
 * instead of silently returning nothing.
 */
type Raw = Omit<TenderHit, "match" | "building">;
export type Source = { name: string; countries: string[] | null; load: (country: string) => Promise<Raw[]> };

const AGENT = { "User-Agent": "DahuaBDMTool/1.0 (tender notice reader)" };
async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res;
}

/** These pages change a few times a day at most */
const cache = new Map<string, { at: number; value: Promise<unknown> }>();
function hourly<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}
export const clearTenderCache = () => cache.clear();

const day = (y: string, m: string, d: string) => {
  const t = new Date(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T12:00:00Z`);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};
const rowsOf = (html: string) => html.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
const cellOf = (row: string, cls: string) => new RegExp(`<td[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</td>`, "i").exec(row)?.[1] ?? "";
const ref = (v: string) => (/^n\/?a$/i.test(v) ? null : v.replace(/[^A-Za-z0-9 /.\-_#()]/g, "").trim().slice(0, 60) || null);

/* ---- Caribbean Development Bank: one list for the region ---- */
const CDB = "https://www.caribank.org";
type CdbRow = Raw & { place: string };
export function parseCdb(html: string): CdbRow[] {
  if (!/views-field-field-cdb-role-service/.test(html)) throw new Error("caribank.org: the page has changed");
  return rowsOf(html).flatMap((r): CdbRow[] => {
    const cell = cellOf(r, "views-field-field-cdb-role-service");
    const href = /href="([^"]+)"/.exec(cell)?.[1];
    const title = cleanText(cell, 200);
    if (!href || !title) return [];
    const place = cleanText(cellOf(r, "views-field-field-cdb-country-tag"), 120);
    const closing = /datetime="([^"]+)"/.exec(cellOf(r, "views-field-field-date-of-approval"))?.[1];
    const at = closing ? new Date(closing) : null;
    return [{
      title,
      url: new URL(href, CDB).toString(),
      snippet: [cleanText(cellOf(r, "views-field-field-cdb-contract-awards-type"), 60), cleanText(cellOf(r, "views-field-field-sector-tag"), 80), place].filter(Boolean).join(" · "),
      source: "Caribbean Development Bank",
      published: null,
      closing: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null,
      reference: null,
      buyer: "Caribbean Development Bank",
      place,
    }];
  });
}
const plain = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^the /, "").replace(/\bst\.? /g, "saint ");
const cdb: Source = {
  name: "Caribbean Development Bank",
  countries: null,
  load: async (country) => {
    const all = await hourly("cdb", async () => parseCdb(await (await get(`${CDB}/work-with-us/procurement/procurement-notices`)).text()));
    const name = plain(countryByCode(country)!.name.en);
    // Regional and bank-wide notices are open to firms from every member country
    return all.filter((r) => plain(r.place).includes(name) || /regional|cdb/i.test(r.place)).map(({ place: _p, ...r }) => r);
  },
};

/* ---- Trinidad and Tobago: ProcureTT (Office of Procurement Regulation) ---- */
const OPR = "https://procurett.oprtt.org/tenders/";
export function parseProcureTT(html: string): Raw[] {
  if (!/gv-field-5-5/.test(html)) throw new Error("procurett.oprtt.org: the page has changed");
  return rowsOf(html).flatMap((r): Raw[] => {
    const title = cleanText(cellOf(r, "gv-field-5-5"), 200);
    if (!title || !/open/i.test(cleanText(cellOf(r, "gv-field-5-20"), 20))) return [];
    const number = ref(cleanText(cellOf(r, "gv-field-5-2"), 80));
    const d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(cleanText(cellOf(r, "gv-field-5-10"), 40));
    const file = /href="(https:\/\/procurett\.oprtt\.org\/[^"]*gf-download[^"]*)"/.exec(r)?.[1].replace(/&amp;/g, "&");
    const url = number ? `${OPR}?${new URLSearchParams({ filter_2: number, mode: "all" })}` : file;
    if (!url) return [];
    return [{
      title,
      url,
      snippet: cleanText(cellOf(r, "gv-field-5-22"), 200),
      source: "ProcureTT",
      published: null,
      closing: d ? day(d[3], d[2], d[1]) : null,
      reference: number,
      buyer: cleanText(cellOf(r, "gv-field-5-4"), 120) || null,
    }];
  });
}
const procureTT: Source = {
  name: "ProcureTT",
  countries: ["TT"],
  load: () =>
    hourly("opr", async () => {
      // Newest first, 50 a page. The site keeps long-closed notices as "Open", so three pages are plenty.
      const pages = await Promise.all([1, 2, 3].map(async (n) => parseProcureTT(await (await get(`${OPR}?filter_20=Open&mode=all${n > 1 ? `&pagenum=${n}` : ""}`)).text())));
      return pages.flat();
    }),
};

/* ---- Guyana: NPTAB eProcure ---- */
const GY = "https://eprocure.gov.gy";
export function parseGuyana(body: unknown): Raw[] {
  const list = (body as { message?: unknown })?.message;
  if (!Array.isArray(list)) throw new Error("eprocure.gov.gy: the answer has changed");
  return (list as Record<string, unknown>[]).flatMap((n): Raw[] => {
    const title = cleanText(String(n.project_name ?? "").normalize("NFKC").replace(/^\s*\d+\.\s+/, ""), 200);
    const id = String(n.project_id ?? "");
    if (!title || !/^[A-Z0-9-]{4,30}$/.test(id)) return [];
    const file = (n.advertisement_documents as { document_file?: string }[] | undefined)?.[0]?.document_file;
    const date = (v: unknown) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
      return m ? day(m[1], m[2], m[3]) : null;
    };
    return [{
      title,
      // The # part keeps notices that share one advertisement apart
      url: `${file?.startsWith("/files/") ? new URL(file, GY).toString() : `${GY}/`}#${id}`,
      snippet: [cleanText(n.procurement_nature, 60), cleanText(n.procurement_method, 60), Array.isArray(n.regions) ? cleanText(n.regions.join(", "), 80) : ""].filter(Boolean).join(" · "),
      source: "Guyana eProcure",
      published: date(n.advertisement_date),
      closing: date(n.projected_bid_opening_date),
      reference: id,
      buyer: cleanText(String(n.agency ?? "").replace(/^\d+-/, ""), 120) || null,
    }];
  });
}
const guyana: Source = {
  name: "Guyana eProcure",
  countries: ["GY"],
  load: () => hourly("gy", async () => parseGuyana(await (await get(`${GY}/api/method/doctracker.api.powerbi.get_public_bid_opportunities`)).json())),
};

export const SOURCES: Source[] = [cdb, procureTT, guyana];

import { injectable } from "tsyringe";
import type { z } from "zod";
import { env } from "../../config/env";
import { HttpError } from "../../lib/errors";
import { countryByCode, type SearchLang } from "../../validation/countries";
import type { tenderSearchInput } from "../../validation/rules";
import { tenderWords } from "../../validation/products";
import { SOURCES } from "./officialSources";
import { cleanText, isBuilding, isClosed, looksLikeTender, mentionsAny, scoreTender } from "./tenderText";

type Input = z.infer<typeof tenderSearchInput>;
export type TenderHit = {
  title: string;
  url: string;
  snippet: string;
  source: string;
  published: string | null; // ISO date when known
  closing: string | null; // ISO date when known
  reference: string | null;
  buyer: string | null;
  /** Mentions the product lines picked, or any security equipment when none were */
  match: boolean;
  /** A building or design job that will need security systems later */
  building: boolean;
};

/** Where the World Bank writes a country differently */
const WORLD_BANK_NAMES: Record<string, string> = { BS: "Bahamas, The", LC: "St. Lucia", VC: "St. Vincent and the Grenadines", KN: "St. Kitts and Nevis" };
const DAYS = { WEEK: 7, MONTH: 31, YEAR: 365 } as const;
const BRAVE_AGE = { WEEK: "pw", MONTH: "pm", YEAR: "py" } as const;

/** Two searches per country: security tenders, and big building projects that will need security */
const QUERIES: Record<SearchLang, [string, string]> = {
  en: ["tender CCTV OR \"access control\" OR \"security system\" OR surveillance", "invitation to tender OR \"request for proposals\" construction OR design hospital OR school OR building"],
  es: ["licitación CCTV OR videovigilancia OR \"control de acceso\"", "licitación pública construcción OR diseño hospital OR escuela OR edificio"],
  fr: ["appel d'offres vidéosurveillance OR \"contrôle d'accès\" OR sécurité", "appel d'offres construction OR conception hôpital OR école OR bâtiment"],
  nl: ["aanbesteding camerabewaking OR toegangscontrole OR beveiliging", "aanbesteding bouw OR ontwerp ziekenhuis OR school OR gebouw"],
};

const TENDER_WORD: Record<SearchLang, string> = { en: "tender", es: "licitación", fr: "appel d'offres", nl: "aanbesteding" };

/** Is this notice about what the person sells? */
const matcher = (topics: Input["topics"], country: string) => {
  const words = tenderWords(topics, country);
  return (text: string) => (words.length ? mentionsAny(text, words) : scoreTender(text) > 0);
};

async function getJson(url: URL, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${url.hostname} answered ${res.status}`);
  return res.json();
}

const httpUrl = (v: unknown): string | null => {
  try {
    const u = new URL(String(v));
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
};
const isoOrNull = (v: unknown): string | null => {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

@injectable()
export class TenderService {
  async search(input: Input): Promise<{ items: TenderHit[]; webSearch: boolean; failed: string[] }> {
    const webSearch = Boolean(env.BRAVE_SEARCH_API_KEY);
    const jobs: [string, Promise<TenderHit[]>][] = [["World Bank", this.worldBank(input)], ...SOURCES.filter((s) => !s.countries || s.countries.includes(input.country)).map((s): [string, Promise<TenderHit[]>] => [s.name, this.official(s, input)])];
    if (webSearch) jobs.push(["Web search", this.web(input)]);

    const results = await Promise.allSettled(jobs.map(([, job]) => job));
    const failed = jobs.filter((_, i) => results[i].status === "rejected").map(([name]) => name);
    results.forEach((r) => r.status === "rejected" && console.warn("Tender search:", (r.reason as Error).message));
    if (failed.length === jobs.length) throw new HttpError(502, "The tender sources didn't answer. Try again in a few minutes.");

    const seen = new Set<string>();
    const items = results
      .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
      .filter((t) => !isClosed(t.closing) && !seen.has(t.url) && seen.add(t.url))
      .sort((a, b) => Number(b.match) - Number(a.match) || Number(b.building) - Number(a.building) || (a.closing ?? "9").localeCompare(b.closing ?? "9") || (b.published ?? "").localeCompare(a.published ?? ""));
    return { items: items.slice(0, 200), webSearch, failed };
  }

  /** An official list: everything open, marked by what it is about */
  private async official(source: (typeof SOURCES)[number], { country, keyword, topics }: Input): Promise<TenderHit[]> {
    const matches = matcher(topics, country);
    return (await source.load(country)).flatMap((r) => {
      const text = `${r.title} ${r.snippet}`;
      if (keyword && !mentionsAny(`${text} ${r.buyer ?? ""}`, [keyword])) return [];
      return [{ ...r, match: matches(text), building: isBuilding(text) }];
    });
  }

  /** World Bank procurement notices: a free, public, official API */
  private async worldBank({ country, age, keyword, topics }: Input): Promise<TenderHit[]> {
    const matches = matcher(topics, country);
    const name = WORLD_BANK_NAMES[country] ?? countryByCode(country)!.name.en;
    const url = new URL("https://search.worldbank.org/api/v2/procnotices");
    url.search = new URLSearchParams({ format: "json", rows: "50", srt: "noticedate", order: "desc", project_ctry_name: name, ...(keyword ? { qterm: keyword } : {}) }).toString();
    const body = (await getJson(url)) as { procnotices?: Record<string, unknown>[] | Record<string, Record<string, unknown>> };
    const rows = Object.values(body.procnotices ?? {}) as Record<string, unknown>[];
    const oldest = Date.now() - DAYS[age] * 86_400_000;

    return rows.flatMap((n): TenderHit[] => {
      const published = isoOrNull(n.noticedate);
      // Filter here as well: some notices come back without the country asked for
      const same = String(n.project_ctry_name ?? "").toLowerCase().includes(name.toLowerCase());
      if (!same || !published || new Date(published).getTime() < oldest) return [];
      if (/award/i.test(String(n.notice_type ?? ""))) return [];
      const id = String(n.id ?? "");
      if (!/^[A-Za-z0-9]{4,20}$/.test(id)) return [];
      const title = cleanText(n.bid_description || n.project_name, 200);
      if (!title) return [];
      const text = cleanText(n.notice_text, 20_000);
      return [{
        title,
        url: `https://projects.worldbank.org/en/projects-operations/procurement-detail/${id}`,
        snippet: [cleanText(n.notice_type, 80), cleanText(n.project_name, 160)].filter(Boolean).join(" · "),
        source: "World Bank",
        published,
        closing: isoOrNull(n.submission_deadline_date),
        reference: cleanText(n.bid_reference_no, 60).replace(/[^A-Za-z0-9 /.\-_#()]/g, "").trim() || null,
        buyer: cleanText(n.contact_organization, 120) || null,
        match: matches(`${title} ${text}`),
        building: isBuilding(title),
      }];
    });
  }

  /** Web search through Brave's paid API. Results are shown, never stored. */
  private async web({ country, age, keyword, topics }: Input): Promise<TenderHit[]> {
    const matches = matcher(topics, country);
    const c = countryByCode(country)!;
    const lang = c.searchLangs[0];
    // Picked product lines replace the general security search; the big-projects search always runs
    const [security, building] = QUERIES[lang];
    const picked = tenderWords(topics, country).slice(0, 10).map((w) => `"${w}"`).join(" OR ");
    const pages = await Promise.all(
      [picked ? `${TENDER_WORD[lang]} ${picked}` : security, building].map((q) => {
        const url = new URL("https://api.search.brave.com/res/v1/web/search");
        url.search = new URLSearchParams({
          q: `${q} ${keyword ? `"${keyword}" ` : ""}"${lang === "es" ? c.name.es : lang === "fr" ? c.name.fr : c.name.en}"`,
          count: "20",
          freshness: BRAVE_AGE[age],
          text_decorations: "false",
        }).toString();
        return getJson(url, { "X-Subscription-Token": env.BRAVE_SEARCH_API_KEY! });
      }),
    );
    return pages.flatMap((p) => {
      const results = (p as { web?: { results?: Record<string, unknown>[] } }).web?.results ?? [];
      return results.flatMap((r): TenderHit[] => {
        const link = httpUrl(r.url);
        const title = cleanText(r.title, 200);
        const snippet = cleanText(r.description, 300);
        if (!link || !title || !looksLikeTender(`${title} ${snippet} ${link}`)) return [];
        return [{
          title,
          url: link,
          snippet,
          source: new URL(link).hostname.replace(/^www\./, ""),
          published: isoOrNull(r.page_age),
          closing: null, // web pages don't give this reliably, so the person reads it off the notice
          reference: null,
          buyer: null,
          match: matches(`${title} ${snippet}`),
          building: isBuilding(`${title} ${snippet}`),
        }];
      });
    });
  }
}

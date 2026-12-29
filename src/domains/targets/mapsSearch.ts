import { inCountry, searchCompanies, type PlaceResult } from "../../lib/google";
import { scrapeWebsite } from "../../jobs/websiteScraper";
import { countryByCode, normalizePhone, type SearchLang } from "../../validation/countries";
import { sectorLabel, type Sector, type Segment } from "../../validation/targets";
import type { TargetItem } from "./targetResults";

const MINISTRY: Record<SearchLang, string> = { en: "Ministry of", es: "Ministerio de", fr: "Ministère", nl: "Ministerie van" };

/** What to type into Google Maps for each kind of target. Each line is one counted search. */
const TERMS: Record<Exclude<Segment, "INSTALLER" | "RESELLER" | "COMPUTER_STORE" | "DISTRIBUTOR" | "OTHER" | "END_USER" | "GOVERNMENT" | "PRIVATE">, Record<SearchLang, string[]>> = {
  TOP_SI: {
    en: ["security systems company", "CCTV and access control company"],
    es: ["empresa de seguridad electrónica", "empresa de CCTV y control de acceso"],
    fr: ["entreprise de sécurité électronique", "entreprise vidéosurveillance contrôle d'accès"],
    nl: ["beveiligingsbedrijf camerasystemen", "security systems company"],
  },
  CONSTRUCTION_MAJOR: { en: ["construction company", "civil engineering contractor"], es: ["empresa constructora", "contratista de ingeniería civil"], fr: ["entreprise de construction", "entreprise de génie civil"], nl: ["bouwbedrijf", "civil engineering contractor"] },
  CONSTRUCTION_SMALL: { en: ["building contractor", "general contractor"], es: ["contratista de construcción", "remodelación y construcción"], fr: ["entreprise du bâtiment", "maçonnerie rénovation"], nl: ["aannemer", "building contractor"] },
  SECURITY_CONSULTANT: { en: ["security consultant", "security consulting company"], es: ["consultor de seguridad", "consultoría en seguridad"], fr: ["consultant en sécurité", "bureau d'études sécurité"], nl: ["beveiligingsadviseur", "security consultant"] },
  PROJECT_MANAGEMENT: { en: ["project management company construction"], es: ["gerencia de proyectos de construcción"], fr: ["gestion de projets construction"], nl: ["project management construction"] },
  QUANTITY_SURVEYOR: { en: ["quantity surveyor"], es: ["ingeniería de costos construcción"], fr: ["économiste de la construction"], nl: ["quantity surveyor"] },
};

export function termsFor(country: string, segment: Segment, sector: Sector | null): string[] {
  const lang = countryByCode(country)!.searchLangs[0];
  // Sector names exist in English, Spanish and French; Google understands English for the Dutch-speaking ones
  const label = sectorLabel(sector, lang === "nl" ? "en" : lang).split(/ and | y | et |,/)[0].trim();
  if (segment === "GOVERNMENT") return [`${MINISTRY[lang === "nl" ? "en" : lang]} ${label}`, { en: `government agency ${label}`, es: `institución pública ${label}`, fr: `organisme public ${label}`, nl: `government agency ${label}` }[lang]];
  if (segment === "PRIVATE") return [label];
  if (segment === "INSTALLER" || segment === "RESELLER" || segment === "COMPUTER_STORE" || segment === "DISTRIBUTOR" || segment === "OTHER" || segment === "END_USER") return [];
  return TERMS[segment][lang];
}

const tidy = (v: string | undefined, max: number) => (v ?? "").replace(/[<>\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() || null;
const NOT_NAME = /[^\p{L}\p{N} &.,'()/\-]/gu;

function toItem(p: PlaceResult, country: string): TargetItem | null {
  const name = tidy((p.displayName?.text ?? "").replace(/[’`]/g, "'").replace(/[–—|]/g, "-").replace(NOT_NAME, " "), 120);
  if (!name || name.length < 2 || !inCountry(p, country)) return null;
  const website = p.websiteUri && /^https?:/i.test(p.websiteUri) && p.websiteUri.length <= 2048 ? p.websiteUri : null;
  return { name, why: null, address: tidy(p.formattedAddress, 250), website, email: null, phone: normalizePhone(p.internationalPhoneNumber ?? p.nationalPhoneNumber, country), contacts: [], sourceUrls: website ? [website] : [] };
}

const GENERIC = /^(info|contact|sales|admin|office|enquir|inquir|procurement|hello|mail|ventas|contacto|accueil)/;
const SOCIAL = /(facebook|instagram|linkedin)\.com/i;

/** The organisations Google Maps knows, with the email each one publishes on its own website */
export async function searchMaps(country: string, segment: Segment, sector: Sector | null, limit: number, budget: number): Promise<TargetItem[]> {
  const where = countryByCode(country)!.name.en;
  const seen = new Set<string>();
  const items: TargetItem[] = [];
  for (const term of termsFor(country, segment, sector).slice(0, budget)) {
    for (const p of (await searchCompanies(`${term} in ${where}`, country)).places ?? []) {
      const found = toItem(p, country);
      // The same place can come up for both searches, or with several branches
      const item = found && !seen.has(p.id) && !seen.has(found.name.toLowerCase()) ? found : null;
      seen.add(p.id);
      if (found) seen.add(found.name.toLowerCase());
      if (item && items.length < limit) items.push(item);
    }
  }
  const queue = items.filter((i) => i.website && !SOCIAL.test(i.website));
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let i = queue.shift(); i; i = queue.shift()) {
        const found = await scrapeWebsite(i.website!, country).catch(() => null);
        i.email = found?.emails.find((e) => GENERIC.test(e)) ?? found?.emails[0] ?? null;
        i.phone ??= found?.phones[0] ?? null;
      }
    }),
  );
  return items;
}

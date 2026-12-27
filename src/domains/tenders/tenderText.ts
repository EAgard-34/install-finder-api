/** Text helpers for tender results (no network, so they can be tested on their own) */

const SECURITY =
  /\b(cctv|surveillance|video ?surveillance|camera[s]?|access control|intrusion|burglar|intercom|security (system|equipment|camera|solution|installation|upgrade)s?|electronic security|biometric|turnstile|perimeter (security|protection)|licen[cs]e plate|\belv\b|low voltage|videovigilancia|c[aá]maras?|control de acceso|vid[eé]osurveillance|contr[oô]le d'acc[eè]s|camerabewaking|toegangscontrole|beveiligingssysteem)\b/gi;
/** Guard services aren't equipment work */
const GUARDS = /\b(security guards?|guard(ing)? services?|security officers?|armed|canine|servicios de vigilancia|gardiennage)\b/i;
const TENDER =
  /\b(tenders?|rfp|rfq|request for (proposals?|quotations?)|invitation (to|for) (bids?|tender|quote|pre-?qualify)|expressions? of interest|eoi|procurement|bidding|bids?|pre-?qualif\w*|licitaci[oó]n|concurso|cotizaci[oó]n|appels? d.offres|march[eé]s? publics?|aanbesteding|inschrijving)\b/i;

export function cleanText(v: unknown, max: number): string {
  return String(v ?? "")
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;|&apos;/g, "'")
    .replace(/[<>\u0000-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export const looksLikeTender = (text: string) => TENDER.test(text);

export function scoreTender(text: string): number {
  const hits = new Set((text.match(SECURITY) ?? []).map((m) => m.toLowerCase())).size;
  return hits === 0 || (GUARDS.test(text) && hits < 2) ? 0 : hits;
}

const WORK = /\b(construct\w*|build|building|erect\w*|design\w*|refurbish\w*|renovat\w*|rehabilitat\w*|upgrad\w*|expansion|extension|supervision|epc|construcci[oó]n|construir|dise[ñn]o|remodelaci[oó]n|rehabilitaci[oó]n|construire|travaux|conception|r[eé]novation|bouw\w*|ontwerp|renovatie)\b/i;
const SITE = /\b(hospitals?|clinics?|health (centre|center|facilit\w+)s?|schools?|universit\w+|colleges?|campus\w*|tvet|airports?|air traffic|terminals?|ports?|harbou?rs?|wharf|police|fire stations?|prisons?|correctional|courts?|ministr\w+|offices?|headquarters|hotels?|stadiums?|sport\w*|malls?|markets?|warehouses?|data cent(re|er)s?|buildings?|housing|facilit\w+|laborator\w+|embass\w+|librar\w+|hospital(es)?|escuelas?|edificios?|aeropuertos?|puertos?|c[aá]rcel|h[oô]pita\w+|[eé]coles?|lyc[eé]es?|b[aâ]timents?|a[eé]roports?|ziekenhuis|gebouw\w*|scholen|luchthaven)\b/i;
/** Building or designing a site that will need cameras and access control */
export const isBuilding = (text: string) => WORK.test(text) && SITE.test(text);

/** Closed = the closing day is over (no time zone is given, so the whole day counts as open) */
export const isClosed = (iso: string | null, now = Date.now()) => iso !== null && new Date(iso).getTime() + 86_400_000 < now;

/** Whether any of these words or phrases appears as a whole word (accents and case don't matter) */
export function mentionsAny(text: string, words: readonly string[]): boolean {
  const plain = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’]/g, "'").toLowerCase();
  const hay = ` ${plain(text).replace(/[^\p{L}\p{N}']+/gu, " ")} `;
  return words.some((w) => {
    const needle = plain(w).replace(/[^\p{L}\p{N}']+/gu, " ").trim();
    return needle !== "" && (hay.includes(` ${needle} `) || hay.includes(` ${needle}s `));
  });
}

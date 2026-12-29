import { env } from "../config/env";
import { HttpError } from "./errors";
import { countUse, used } from "./usage";

export interface PlaceResult {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  addressComponents?: { longText?: string; shortText?: string; types?: string[] }[];
  location?: { latitude?: number; longitude?: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  businessStatus?: string;
}

/** Asking for a phone or website puts a search in Google's "Enterprise" price group (1,000 free a month) */
const COMPANY_FIELDS = ["id", "displayName", "formattedAddress", "addressComponents", "location", "nationalPhoneNumber", "internationalPhoneNumber", "websiteUri", "types", "primaryType", "primaryTypeDisplayName", "businessStatus"];
/** Only where something is: "Pro" price group, with its own 5,000 free a month */
const PLACE_FIELDS = ["id", "addressComponents", "location"];
const FREE_PLACE_LOOKUPS = 5000;

async function ask(body: object, fields: string[], more: boolean) {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY,
      "X-Goog-FieldMask": [...fields.map((f) => `places.${f}`), ...(more ? ["nextPageToken"] : [])].join(","),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("Places error", res.status, await res.text().catch(() => ""));
    throw new HttpError(502, "Google search failed, try again shortly");
  }
  return (await res.json()) as { places?: PlaceResult[]; nextPageToken?: string };
}

export const freeLeft = async () => Math.max(0, env.GOOGLE_FREE_SEARCHES - (await used("google")));

/** One counted company search */
export async function searchCompanies(textQuery: string, regionCode: string, pageToken?: string) {
  const r = await ask({ textQuery, regionCode, pageSize: 20, ...(pageToken ? { pageToken } : {}) }, COMPANY_FIELDS, true);
  await countUse("google");
  return r;
}

export const inCountry = (p: PlaceResult, code: string) =>
  p.addressComponents?.find((a) => a.types?.includes("country"))?.shortText?.toUpperCase() === code;

/** Coordinates of an address, or null. Stops before the free look-ups run out. */
export async function locate(textQuery: string, country: string): Promise<{ lat: number; lng: number } | null> {
  if ((await used("google_place")) >= FREE_PLACE_LOOKUPS - 100) throw new Error("Free address look-ups used up for this month");
  const r = await ask({ textQuery, regionCode: country, pageSize: 1 }, PLACE_FIELDS, false);
  await countUse("google_place");
  const p = r.places?.[0];
  const { latitude, longitude } = p?.location ?? {};
  return p && inCountry(p, country) && typeof latitude === "number" && typeof longitude === "number" ? { lat: latitude, lng: longitude } : null;
}

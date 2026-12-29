import { randomUUID } from "crypto";
import { inject, injectable } from "tsyringe";
import type { Installer } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/errors";
import { freeLeft, inCountry, searchCompanies, type PlaceResult } from "../../lib/google";
import { assignCountry, matchLater, placeQuery } from "../distributors/match";
import { guessKind } from "../kinds/guess";
import { sameCompany, sortByClaude } from "../kinds/sort";
import { classifyTier, detectBrands } from "../../lib/classify";
import { EnrichmentQueue } from "../../jobs/enrichQueue";
import { countryByCode, normalizePhone } from "../../validation/countries";
import { cleanName, type businessSearchInput, type placesSearchInput } from "../../validation/rules";
import { businessTerm, type BusinessType } from "../../validation/businesses";
import { regionByName, townsOf } from "../../validation/regions";

type SearchInput = z.infer<typeof placesSearchInput>;

const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com)$/i;

@injectable()
export class PlacesService {
  constructor(@inject(EnrichmentQueue) private queue: EnrichmentQueue) {}

  /**
   * Google Places (New) Text Search for one country. Several keywords can run in one go
   * (first page of each; each keyword is one paid Google request). Results outside the
   * chosen country are dropped. New places become leads; known ones are left as they are.
   */
  async search(input: SearchInput, userId: string) {
    const country = countryByCode(input.country)!;
    const where = input.area ? `${input.area}, ${country.name.en}` : country.name.en;

    const free = await freeLeft();
    if (!input.allowPaid && input.keywords.length > free) throw new HttpError(402, "Free Google searches used up", { free: [String(free)] });

    const byId = new Map<string, { installer: Installer; isNew: boolean }>();
    let nextPageToken: string | null = null;

    for (const keyword of input.keywords) {
      const body = await searchCompanies(`${keyword} in ${where}`, country.code, input.pageToken);
      if (input.keywords.length === 1) nextPageToken = body.nextPageToken ?? null;
      for (const p of body.places ?? []) {
        if (!inCountry(p, country.code)) continue;
        const r = await this.upsertFromPlace(p, country.code, input.area ?? null, userId);
        const prev = byId.get(r.installer.id);
        byId.set(r.installer.id, { installer: r.installer, isNew: (prev?.isNew ?? false) || r.isNew });
      }
    }

    if (byId.size) {
      // Installer, reseller, computer store...: Claude checks what the words in the name suggested
      const fresh = [...byId.values()].filter((r) => r.isNew).map((r) => r.installer.id);
      if (fresh.length) await sortByClaude(fresh, 25_000);
      await assignCountry(country.code);
      matchLater([country.code]);
      for (const row of await prisma.installer.findMany({ where: { id: { in: [...byId.keys()] } } })) byId.get(row.id)!.installer = row;
    }
    const results = [...byId.values()];
    return {
      installers: results.map((r) => ({ ...r.installer, isNew: r.isNew })),
      newCount: results.filter((r) => r.isNew).length,
      nextPageToken,
    };
  }

  /**
   * End users: every chosen type of business in one town, or in each town of a region.
   * One Google search per type and town. New businesses are saved as END_USER leads.
   */
  async searchBusinesses(input: z.infer<typeof businessSearchInput>, userId: string) {
    const country = countryByCode(input.country)!;
    const towns = input.town ? [input.town] : regionByName(input.country, input.region)!.towns;
    const jobs = towns.flatMap((town) => [...new Set(input.types)].map((type) => ({ town, type })));
    const free = await freeLeft();
    if (!input.allowPaid && jobs.length > free) throw new HttpError(402, "Free Google searches used up", { free: [String(free)] });

    // Ask Google a few at a time, then save one by one so the same place is never added twice
    const answers: { town: string; type: BusinessType; places: PlaceResult[] }[] = [];
    let failed = 0;
    const queue = [...jobs];
    await Promise.all(
      Array.from({ length: 5 }, async () => {
        for (let j = queue.shift(); j; j = queue.shift()) {
          try {
            answers.push({ ...j, places: (await searchCompanies(`${businessTerm(j.type, country.code)} in ${j.town}, ${country.name.en}`, country.code)).places ?? [] });
          } catch {
            failed++;
          }
        }
      }),
    );
    if (failed === jobs.length) throw new HttpError(502, "Google search failed, try again shortly");
    answers.sort((a, b) => towns.indexOf(a.town) - towns.indexOf(b.town) || a.type.localeCompare(b.type));

    const known = new Map(townsOf(country.code).map((t) => [t.toLowerCase(), t]));
    const found = new Map<string, Installer & { isNew: boolean }>();
    for (const { town, type, places } of answers) {
      for (const p of places) {
        if (!inCountry(p, country.code) || p.businessStatus === "CLOSED_PERMANENTLY") continue;
        // Google may answer with a place in the next town: go by its own address
        const locality = p.addressComponents?.find((a) => a.types?.includes("locality"))?.longText ?? "";
        const r = await this.upsertFromPlace(p, country.code, known.get(locality.toLowerCase()) ?? town, userId, type);
        if (r.installer.deletedAt) continue; // removed before
        // Security companies and computer stores among them come back too, saved as what they are
        const before = found.get(r.installer.id);
        found.set(r.installer.id, { ...r.installer, isNew: r.isNew || !!before?.isNew });
      }
    }
    const installers = [...found.values()];
    return { installers, newCount: installers.filter((i) => i.isNew && i.segment === "END_USER").length, searches: jobs.length - failed, failed };
  }

  private async upsertFromPlace(p: PlaceResult, country: string, area: string | null, userId: string, business?: BusinessType) {
    const existing = await prisma.installer.findUnique({ where: { googlePlaceId: p.id } });
    if (existing) return { installer: existing, isNew: false };

    const named = cleanName(p.displayName?.text ?? "");
    const name = named.length >= 2 ? named : "Unnamed business";
    const phone = normalizePhone(p.internationalPhoneNumber ?? p.nationalPhoneNumber, country);

    // Same business already added by hand or from Facebook? Link it instead of duplicating.
    if (phone) {
      const samePhone = await prisma.installer.findFirst({ where: { phone, googlePlaceId: null, deletedAt: null } });
      if (samePhone) {
        const linked = await prisma.installer.update({
          where: { id: samePhone.id },
          data: { googlePlaceId: p.id, address: samePhone.address ?? p.formattedAddress?.slice(0, 250) },
        });
        return { installer: linked, isNew: false };
      }
    }

    let website: string | null = null;
    let facebookUrl: string | null = null;
    if (p.websiteUri) {
      try {
        const host = new URL(p.websiteUri).hostname.replace(/^www\./, "");
        if (SOCIAL.test(host)) facebookUrl = p.websiteUri.slice(0, 2048);
        else website = p.websiteUri.slice(0, 2048);
      } catch {
        /* ignore bad URLs */
      }
    }

    const locality = p.addressComponents?.find((a) => a.types?.includes("locality"))?.longText?.slice(0, 60) ?? null;
    const googleType = (p.primaryTypeDisplayName?.text ?? p.primaryType?.replace(/_/g, " "))?.slice(0, 80) ?? null;
    const guess = guessKind(name, googleType, p.types ?? []);
    const address = p.formattedAddress?.slice(0, 250) ?? null;
    // One of the saved distributors? Then its address is known now as well
    const dist = (await prisma.distributor.findMany({ where: { country, deletedAt: null } })).find((d) => sameCompany(d.name, name));
    if (dist && !dist.address && address) await prisma.distributor.update({ where: { id: dist.id }, data: { address, area: dist.area ?? area ?? locality } });
    const kind = dist ? { segment: "DISTRIBUTOR", kindBy: "HAND" }
      : business && !(guess.sure && guess.kind !== "END_USER" && guess.kind !== "OTHER") ? { segment: "END_USER", sector: business, stage: "NEW", kindBy: "AUTO" }
      : { segment: guess.kind, sector: guess.sector, kindBy: "AUTO", ...(guess.kind === "END_USER" ? { stage: "NEW" } : {}) };
    const text = `${name} ${(p.types ?? []).join(" ")}`;
    const at = p.location;
    const installer = await prisma.installer.create({
      data: {
        lat: at?.latitude ?? null,
        lng: at?.longitude ?? null,
        // Same text the address look-up would use, so it isn't looked up again
        geoKey: at && p.formattedAddress ? placeQuery([p.formattedAddress.slice(0, 250)], country) : null,
        id: randomUUID(),
        country,
        name,
        phone,
        whatsapp: phone,
        website,
        facebookUrl,
        address,
        googleType,
        area: area ?? locality,
        ...kind,
        tier: classifyTier(text),
        brands: detectBrands(text),
        source: "GOOGLE_PLACES",
        googlePlaceId: p.id,
        createdById: userId,
        updatedAt: new Date(),
        enrichmentStatus: website ? "PENDING" : "NONE",
      },
    });
    if (website) await this.queue.add(installer.id);
    return { installer, isNew: true };
  }
}

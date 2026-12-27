import { randomUUID } from "crypto";
import { inject, injectable } from "tsyringe";
import type { Installer } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/errors";
import { freeLeft, inCountry, searchCompanies, type PlaceResult } from "../../lib/google";
import { assignCountry, matchLater, placeQuery } from "../distributors/match";
import { classifyTier, detectBrands } from "../../lib/classify";
import { EnrichmentQueue } from "../../jobs/enrichQueue";
import { countryByCode, normalizePhone } from "../../validation/countries";
import type { placesSearchInput } from "../../validation/rules";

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

  private async upsertFromPlace(p: PlaceResult, country: string, area: string | null, userId: string) {
    const existing = await prisma.installer.findUnique({ where: { googlePlaceId: p.id } });
    if (existing) return { installer: existing, isNew: false };

    const name = (p.displayName?.text ?? "Unnamed business").slice(0, 120);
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
        address: p.formattedAddress?.slice(0, 250) ?? null,
        area: area ?? locality,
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

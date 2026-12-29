import { inject, injectable } from "tsyringe";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { assignCountry, matchLater } from "../distributors/match";
import { EnrichmentQueue } from "../../jobs/enrichQueue";
import {
  activityInput,
  distributorInput,
  projectInput,
  specifierInput,
  installerInput,
  invitationInput,
  kpiInput,
  isoDate,
  promoSendInput,
  promotionInput,
  trainingInput,
  uuid,
  waGroupInput,
} from "../../validation/rules";

export const ENTITIES = ["installer", "training", "invitation", "promotion", "promosend", "distributor", "specifier", "project", "activity", "kpi", "wagroup"] as const;
type EntityName = (typeof ENTITIES)[number];
/** Private to the person who made them: never sent to, or changed by, anyone else */
const PERSONAL: readonly EntityName[] = ["activity", "kpi", "wagroup"];

export const pushBody = z.object({
  changes: z
    .array(
      z.object({
        entity: z.enum(ENTITIES),
        op: z.enum(["upsert", "delete"]),
        id: uuid,
        updatedAt: isoDate,
        data: z.unknown().optional(),
      }),
    )
    .max(200, "Send at most 200 changes at a time"),
});
export type PushBody = z.infer<typeof pushBody>;

type Outcome =
  | { id: string; result: "applied" }
  | { id: string; result: "stale" } // server already has a newer edit
  | { id: string; result: "rejected"; error: string; fields?: unknown };

const rejected = (id: string, error: z.ZodError): Outcome => ({
  id,
  result: "rejected",
  error: "invalid",
  fields: error.flatten().fieldErrors,
});

@injectable()
export class SyncService {
  constructor(@inject(EnrichmentQueue) private queue: EnrichmentQueue) {}

  async push(body: PushBody, userId: string): Promise<Outcome[]> {
    const out: Outcome[] = [];
    const touched = new Set<string>(); // countries where a company or distributor changed
    for (const change of body.changes) {
      try {
        const outcome = await this.apply(change, userId);
        out.push(outcome);
        if (outcome.result === "applied" && (change.entity === "installer" || change.entity === "distributor")) {
          const row = await (change.entity === "installer" ? prisma.installer : (prisma.distributor as unknown as typeof prisma.installer)).findUnique({ where: { id: change.id }, select: { country: true } });
          if (row) touched.add(row.country);
        }
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          out.push({ id: change.id, result: "rejected", error: "duplicate" });
        } else if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") {
          out.push({ id: change.id, result: "rejected", error: "missing_parent" });
        } else {
          console.error(e);
          out.push({ id: change.id, result: "rejected", error: "server_error" });
        }
      }
    }
    // At once with what is known, then again when the addresses have been looked up
    for (const c of touched) await assignCountry(c).catch((e) => console.error("Distributor match:", c, e));
    if (touched.size) matchLater(touched);
    return out;
  }

  private model(entity: EntityName) {
    return {
      installer: prisma.installer,
      training: prisma.trainingSession,
      invitation: prisma.invitation,
      promotion: prisma.promotion,
      promosend: prisma.promoSend,
      distributor: prisma.distributor,
      specifier: prisma.specifier,
      project: prisma.project,
      activity: prisma.activity,
      kpi: prisma.kpi,
      wagroup: prisma.waGroup,
    }[entity] as unknown as {
      findUnique(args: { where: { id: string } }): Promise<{ updatedAt: Date; userId?: string; stage?: string } | null>;
      update(args: unknown): Promise<unknown>;
    };
  }

  private async apply(change: PushBody["changes"][number], userId: string): Promise<Outcome> {
    const incomingAt = new Date(change.updatedAt);
    const model = this.model(change.entity);
    const existing = await model.findUnique({ where: { id: change.id } });
    if (existing && PERSONAL.includes(change.entity) && existing.userId !== userId) {
      return { id: change.id, result: "rejected", error: "forbidden" };
    }
    if (existing && existing.updatedAt > incomingAt) return { id: change.id, result: "stale" };

    if (change.op === "delete") {
      if (existing) await model.update({ where: { id: change.id }, data: { deletedAt: new Date(), updatedAt: incomingAt } });
      return { id: change.id, result: "applied" };
    }

    const raw = { ...(change.data as object), id: change.id, updatedAt: change.updatedAt };

    switch (change.entity) {
      case "installer": {
        const parsed = installerInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, businessVerifiedAt, researchedAt, siSignedAt, distributorId, distributorLocked, siTargetAt, profile, segment: sentSegment, kindBy, sector, ...rest } = parsed.data;
        // Sorted by Claude, or by hand on another phone, since this phone last looked: keep that
        const before = existing as { segment?: string; sector?: string | null; kindBy?: string | null } | null;
        const keepKind = !!before && kindBy !== "HAND" && (before.kindBy === "HAND" || (before.kindBy === "AI" && kindBy !== "AI"));
        const segment = keepKind ? undefined : sentSegment;
        // Left out (older app) = leave as it is; null = clear it
        const keepOrDate = (v?: string | null) => (v === undefined ? undefined : v ? new Date(v) : null);
        const data = {
          ...rest,
          businessVerifiedAt: businessVerifiedAt ? new Date(businessVerifiedAt) : null,
          researchedAt: keepOrDate(researchedAt),
          siSignedAt: keepOrDate(siSignedAt),
          // "Top 30" from an older app = an installer with the SI badge
          segment: segment === "TOP_SI" ? "INSTALLER" : segment,
          siTargetAt: segment === "TOP_SI" ? new Date(updatedAt) : keepOrDate(siTargetAt),
          sector: keepKind ? undefined : sector,
          kindBy: keepKind ? undefined : kindBy,
          profile: profile === null ? Prisma.DbNull : profile,
          // The phone may only choose a distributor by locking it; the nearest one is worked out here
          ...(distributorLocked === undefined ? {} : distributorLocked && distributorId ? { distributorId, distributorLocked: true } : { distributorLocked: false }),
        };
        const isNewWithSite = !existing && !!data.website;
        await prisma.installer.upsert({
          where: { id },
          update: { ...data, updatedAt: new Date(updatedAt), deletedAt: null },
          create: {
            ...data,
            id,
            updatedAt: new Date(updatedAt),
            source: "MANUAL",
            createdById: userId,
            enrichmentStatus: isNewWithSite ? "PENDING" : "NONE",
          },
        });
        if (isNewWithSite) await this.queue.add(id);
        return { id, result: "applied" };
      }

      case "training": {
        const parsed = trainingInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, startsAt, endsAt, ...rest } = parsed.data;
        const data = { ...rest, startsAt: new Date(startsAt), endsAt: new Date(endsAt), updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.trainingSession.upsert({ where: { id }, update: data, create: { id, ...data } });
        return { id, result: "applied" };
      }

      case "promotion": {
        const parsed = promotionInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, ...rest } = parsed.data;
        const data = { ...rest, updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.promotion.upsert({ where: { id }, update: data, create: { id, ...data } });
        return { id, result: "applied" };
      }

      case "distributor": {
        const parsed = distributorInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, ...rest } = parsed.data;
        const data = { ...rest, updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.distributor.upsert({ where: { id }, update: data, create: { id, ...data } });
        return { id, result: "applied" };
      }

      case "specifier": {
        const parsed = specifierInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, ...rest } = parsed.data;
        const data = { ...rest, updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.specifier.upsert({ where: { id }, update: data, create: { id, ...data } });
        return { id, result: "applied" };
      }

      case "project": {
        const parsed = projectInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, closingDate, handedOffAt, protectedUntil, oppRegisteredAt, ...rest } = parsed.data;
        // Linked records must exist and be in the same country (no cross-country hand-offs)
        if (rest.siInstallerId) {
          const si = await prisma.installer.findUnique({ where: { id: rest.siInstallerId } });
          if (!si || si.deletedAt) return { id, result: "rejected", error: "missing_parent" };
          if (si.country !== rest.country) return { id, result: "rejected", error: "invalid", fields: { siInstallerId: ["v.sameCountry"] } };
        }
        if (rest.distributorId) {
          const d = await prisma.distributor.findUnique({ where: { id: rest.distributorId } });
          if (!d || d.deletedAt) return { id, result: "rejected", error: "missing_parent" };
        }
        if (rest.specifierId) {
          const sp = await prisma.specifier.findUnique({ where: { id: rest.specifierId } });
          if (!sp || sp.deletedAt) return { id, result: "rejected", error: "missing_parent" };
        }
        const toDate = (v?: string | null) => (v ? new Date(v) : null);
        const data = {
          ...rest,
          closingDate: toDate(closingDate),
          handedOffAt: toDate(handedOffAt),
          protectedUntil: toDate(protectedUntil),
          oppRegisteredAt: oppRegisteredAt === undefined ? undefined : toDate(oppRegisteredAt),
          updatedAt: new Date(updatedAt),
          deletedAt: null,
        };
        await prisma.project.upsert({ where: { id }, update: data, create: { id, ...data } });
        if (existing?.stage !== rest.stage) {
          // The first time a project reaches a stage is what counts towards KPIs
          await prisma.projectStageEvent.upsert({
            where: { projectId_stage: { projectId: id, stage: rest.stage } },
            update: {},
            create: { projectId: id, stage: rest.stage, at: new Date(updatedAt) },
          });
        }
        return { id, result: "applied" };
      }

      case "activity": {
        const parsed = activityInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, startsAt, completedAt, ...rest } = parsed.data;
        const data = {
          ...rest,
          startsAt: new Date(startsAt),
          completedAt: completedAt ? new Date(completedAt) : null,
          updatedAt: new Date(updatedAt),
          deletedAt: null,
        };
        await prisma.activity.upsert({ where: { id }, update: data, create: { id, userId, ...data } });
        return { id, result: "applied" };
      }

      case "kpi": {
        const parsed = kpiInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, ...rest } = parsed.data;
        const data = { ...rest, updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.kpi.upsert({ where: { id }, update: data, create: { id, userId, ...data } });
        return { id, result: "applied" };
      }

      case "wagroup": {
        const parsed = waGroupInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const { id, updatedAt, ...rest } = parsed.data;
        const data = { ...rest, updatedAt: new Date(updatedAt), deletedAt: null };
        await prisma.waGroup.upsert({ where: { id }, update: data, create: { id, userId, ...data } });
        return { id, result: "applied" };
      }

      case "promosend": {
        const parsed = promoSendInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const s = parsed.data;
        const installer = await prisma.installer.findUnique({ where: { id: s.installerId } });
        if (!installer || installer.deletedAt) return { id: s.id, result: "rejected", error: "missing_parent" };
        const data = { sentAt: new Date(s.sentAt), updatedAt: new Date(s.updatedAt), deletedAt: null };
        await prisma.promoSend.upsert({
          where: { id: s.id },
          update: data,
          create: { id: s.id, promotionId: s.promotionId, installerId: s.installerId, ...data },
        });
        return { id: s.id, result: "applied" };
      }

      case "invitation": {
        const parsed = invitationInput.safeParse(raw);
        if (!parsed.success) return rejected(change.id, parsed.error);
        const inv = parsed.data;
        const installer = await prisma.installer.findUnique({ where: { id: inv.installerId } });
        if (!installer || installer.deletedAt) return { id: inv.id, result: "rejected", error: "missing_parent" };
        if (installer.optOut && !existing) return { id: inv.id, result: "rejected", error: "opted_out" };

        const toDate = (v?: string | null) => (v ? new Date(v) : null);
        const data = {
          status: inv.status,
          invitedAt: toDate(inv.invitedAt),
          registeredAt: toDate(inv.registeredAt),
          attendedAt: toDate(inv.attendedAt),
          updatedAt: new Date(inv.updatedAt),
          deletedAt: null,
        };
        await prisma.$transaction([
          prisma.invitation.upsert({
            where: { id: inv.id },
            update: data,
            create: { id: inv.id, installerId: inv.installerId, sessionId: inv.sessionId, checkInCode: inv.checkInCode, ...data },
          }),
          // Keep the lead's pipeline status in step with its furthest invitation step
          prisma.installer.update({
            where: { id: inv.installerId },
            data: { status: this.leadStatusFor(installer.status, inv.status), updatedAt: new Date(inv.updatedAt) },
          }),
        ]);
        return { id: inv.id, result: "applied" };
      }
    }
  }

  private leadStatusFor(current: string, inv: string) {
    const order = ["NEW", "INVITED", "REGISTERED", "ATTENDED", "FIRST_ORDER"];
    if (current === "NOT_INTERESTED" || current === "FIRST_ORDER") return current as "NOT_INTERESTED" | "FIRST_ORDER";
    if (inv === "DECLINED") return current as "NEW";
    return (order.indexOf(inv) > order.indexOf(current) ? inv : current) as "INVITED";
  }

  /** Everything changed since the cursor, including soft-deletes. */
  async pull(since: Date | null, userId: string) {
    const serverTime = new Date();
    const where = since
      ? { serverUpdatedAt: { gt: since, lte: serverTime } }
      : { deletedAt: null, serverUpdatedAt: { lte: serverTime } };
    const LIMIT = 5000;
    const mine = { where: { ...where, userId }, take: LIMIT, orderBy: { serverUpdatedAt: "asc" as const } };
    const args = { where, take: LIMIT, orderBy: { serverUpdatedAt: "asc" as const } };
    const [installers, trainings, invitations, promotions, promoSends, distributors, specifiers, projects, activities, kpis, waGroups] = await Promise.all([
      prisma.installer.findMany(args),
      prisma.trainingSession.findMany(args),
      prisma.invitation.findMany(args),
      prisma.promotion.findMany(args),
      prisma.promoSend.findMany(args),
      prisma.distributor.findMany(args),
      prisma.specifier.findMany(args),
      prisma.project.findMany(args),
      prisma.activity.findMany(mine),
      prisma.kpi.findMany(mine),
      prisma.waGroup.findMany(mine),
    ]);
    const lists: { serverUpdatedAt: Date }[][] = [installers, trainings, invitations, promotions, promoSends, distributors, specifiers, projects, activities, kpis, waGroups];
    const full = lists.filter((l) => l.length === LIMIT);
    const cursor = full.length
      ? new Date(Math.min(...full.map((l) => l[l.length - 1].serverUpdatedAt.getTime())))
      : serverTime;
    return { installers, trainings, invitations, promotions, promoSends, distributors, specifiers, projects, activities, kpis, waGroups, cursor: cursor.toISOString(), more: full.length > 0 };
  }
}

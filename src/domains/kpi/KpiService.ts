import { injectable } from "tsyringe";
import { prisma } from "../../lib/prisma";
import { SECURITY_SEGMENTS } from "../../validation/targets";
import type { KPI_METRICS, KPI_PERIODS } from "../../validation/rules";

type Period = (typeof KPI_PERIODS)[number];
type Metric = Exclude<(typeof KPI_METRICS)[number], "CUSTOM">;
type Ranges = Record<Period, { from: string; to: string }>;

/**
 * Counts what actually happened in each period from the saved records, so a KPI can't drift from the work.
 * Installers, trainings and projects are shared by the team; meetings and follow-ups are the person's own.
 */
@injectable()
export class KpiService {
  async progress(userId: string, ranges: Ranges): Promise<Record<Metric, Record<Period, number>>> {
    const periods = Object.keys(ranges) as Period[];
    const counted = await Promise.all(periods.map((p) => this.count(userId, new Date(ranges[p].from), new Date(ranges[p].to))));
    const out = {} as Record<Metric, Record<Period, number>>;
    for (const metric of Object.keys(counted[0]) as Metric[]) {
      out[metric] = Object.fromEntries(periods.map((p, i) => [p, counted[i][metric]])) as Record<Period, number>;
    }
    return out;
  }

  private async count(userId: string, from: Date, to: Date): Promise<Record<Metric, number>> {
    const within = { gte: from, lt: to };
    const live = { deletedAt: null };
    const done = (types: string[]) =>
      prisma.activity.count({ where: { ...live, userId, status: "DONE", completedAt: within, type: { in: types } } });
    const heldUntil = new Date(Math.min(to.getTime(), Date.now()));

    const reached = async (stage: string) => {
      const events = await prisma.projectStageEvent.findMany({ where: { stage, at: within }, select: { projectId: true } });
      return events.map((e: { projectId: string }) => e.projectId);
    };
    const [specified, wonIds] = await Promise.all([reached("SPEC_IN"), reached("WON")]);

    const security = { segment: { in: [...SECURITY_SEGMENTS] } };
    const [signed, registered, added, verified, meetings, followUps, trainings, trained, projects, specifiedLive, won] = await Promise.all([
      prisma.installer.count({ where: { ...live, siSignedAt: within } }),
      prisma.project.aggregate({ where: { ...live, oppRegisteredAt: within }, _sum: { estValueUsd: true } }),
      prisma.installer.count({ where: { ...live, ...security, createdAt: within } }),
      prisma.installer.count({ where: { ...live, registeredBusiness: true, businessVerifiedAt: within } }),
      done(["MEETING", "SITE_VISIT"]),
      done(["CALL", "FOLLOW_UP", "MESSAGE", "EMAIL"]),
      prisma.trainingSession.count({ where: { ...live, endsAt: { gte: from, lt: heldUntil } } }),
      prisma.invitation.count({ where: { ...live, status: "ATTENDED", attendedAt: within } }),
      prisma.project.count({ where: { ...live, createdAt: within } }),
      prisma.project.count({ where: { ...live, id: { in: specified } } }),
      // Still marked as won: a project moved back out of Won no longer counts
      prisma.project.aggregate({ where: { ...live, stage: "WON", id: { in: wonIds } }, _count: true, _sum: { estValueUsd: true } }),
    ]);

    return {
      SI_SIGNED: signed,
      VALUE_REGISTERED_USD: registered._sum.estValueUsd ?? 0,
      INSTALLERS_ADDED: added,
      INSTALLERS_VERIFIED: verified,
      MEETINGS: meetings,
      FOLLOW_UPS: followUps,
      TRAININGS_HELD: trainings,
      INSTALLERS_TRAINED: trained,
      PROJECTS_ADDED: projects,
      PROJECTS_SPECIFIED: specifiedLive,
      PROJECTS_WON: won._count,
      VALUE_WON_USD: won._sum.estValueUsd ?? 0,
    };
  }
}

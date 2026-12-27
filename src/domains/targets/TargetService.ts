import { injectable } from "tsyringe";
import type { TargetSearch } from "@prisma/client";
import type { z } from "zod";
import { env } from "../../config/env";
import { ClaudeError, askClaude, explain } from "../../lib/claude";
import { HttpError } from "../../lib/errors";
import { freeLeft } from "../../lib/google";
import { prisma } from "../../lib/prisma";
import type { targetSearchInput } from "../../validation/rules";
import { SEGMENT_INFO, type Sector, type Segment } from "../../validation/targets";
import { searchMaps } from "./mapsSearch";
import { RESULT_SCHEMA, buildPrompt, cleanItems, confirmContacts, mergeItems, type TargetItem } from "./targetResults";

type Input = z.infer<typeof targetSearchInput>;
const DAY = 86_400_000;
/** A saved result is reused for this long */
const FRESH_MS = 30 * DAY;
/** A search still "running" after this long was cut off by a restart */
const STUCK_MS = 15 * 60_000;

/** `error` is stored as "code|details" */
export const problemText = (e: ClaudeError) => `${e.code}|${e.detail}`.slice(0, 300);
export const searchView = <T>(r: TargetSearch) => {
  const stuck = r.status === "RUNNING" && Date.now() - r.startedAt.getTime() > STUCK_MS;
  const [code, ...detail] = (stuck ? "failed|The server restarted during the search" : r.error ?? "").split("|");
  return {
    id: r.id,
    status: stuck ? "FAILED" : r.status,
    items: r.items as unknown as T[],
    finishedAt: r.finishedAt,
    /** With status DONE: the results are from Google only, because the rest didn't work */
    error: code || null,
    detail: detail.join("|") || null,
  };
};
const view = (r: TargetSearch) => ({ ...searchView<TargetItem>(r), sector: r.sector || null });

/** Counts a search through Claude towards the daily limit, or refuses it */
export async function takeDailySearch(userId: string) {
  const today = await prisma.targetSearchRun.count({ where: { startedAt: { gt: new Date(Date.now() - DAY) } } });
  if (today >= env.TARGET_SEARCHES_PER_DAY) throw new HttpError(429, "Search limit reached for today");
  await prisma.targetSearchRun.create({ data: { userId } });
}

@injectable()
export class TargetService {
  /**
   * Starts a search, or returns the saved one. Two steps, in the background:
   * 1. Google Maps gives the organisations, phones, websites and addresses (shown as soon as they are in).
   * 2. Claude searches the web for the people and their emails.
   * If step 2 doesn't work, the results of step 1 stay, with the reason.
   */
  async start(input: Input, userId: string) {
    const key = { country: input.country, segment: input.segment, sector: input.sector ?? "" };
    const saved = await prisma.targetSearch.findUnique({ where: { country_segment_sector: key } });
    if (saved) {
      const now = view(saved);
      if (now.status === "RUNNING") return now;
      const fresh = saved.finishedAt && Date.now() - saved.finishedAt.getTime() < FRESH_MS;
      if (now.status === "DONE" && !now.error && fresh && !input.refresh) return now;
    }
    await takeDailySearch(userId);
    const begin = { status: "RUNNING", error: null, startedAt: new Date() };
    const row = await prisma.targetSearch.upsert({ where: { country_segment_sector: key }, update: begin, create: { ...key, ...begin } });
    void this.run(row, input.country, input.segment, input.sector).catch((e) => console.error("Target search:", e));
    return view(row);
  }

  async get(id: string) {
    const row = await prisma.targetSearch.findUnique({ where: { id } });
    if (!row) throw new HttpError(404, "Search not found");
    return view(row);
  }

  private async run(row: TargetSearch, country: string, segment: Segment, sector: Sector | null) {
    const { id } = row;
    const { limit } = SEGMENT_INFO[segment];
    const old = row.items as unknown as TargetItem[];
    const save = (data: object) => prisma.targetSearch.update({ where: { id }, data });

    const maps = await searchMaps(country, segment, sector, Math.max(limit, 20), await freeLeft()).catch((e) => {
      console.error("Target search, Google:", e instanceof Error ? e.message : e);
      return [] as TargetItem[];
    });
    // Show these while the web search runs, unless better ones are already saved
    if (maps.length && !old.length) await save({ items: maps as object[] });

    try {
      const found = cleanItems(await askClaude({ content: buildPrompt(country, segment, sector, maps), schema: RESULT_SCHEMA, searches: 12 }), country, limit);
      const items = mergeItems(await confirmContacts(found), maps, Math.max(limit, 20));
      await save({ status: "DONE", items: items as object[], finishedAt: new Date() });
    } catch (e) {
      const why = explain(e);
      console.error("Target search, Claude:", why.message);
      // Keep whatever is useful: the last full result, or else Google's list
      const items = old.some((i) => i.contacts.length) ? old : maps.length ? maps : old;
      await save(items.length ? { status: "DONE", items: items as object[], finishedAt: new Date(), error: problemText(why) } : { status: "FAILED", error: problemText(why) }).catch(() => {});
    }
  }
}

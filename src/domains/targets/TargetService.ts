import Anthropic from "@anthropic-ai/sdk";
import { injectable } from "tsyringe";
import type { TargetSearch } from "@prisma/client";
import type { z } from "zod";
import { env } from "../../config/env";
import { HttpError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { targetSearchInput } from "../../validation/rules";
import { SEGMENT_INFO, type Sector, type Segment } from "../../validation/targets";
import { RESULT_SCHEMA, buildPrompt, cleanItems, confirmContacts, type TargetItem } from "./targetResults";

type Input = z.infer<typeof targetSearchInput>;
const DAY = 86_400_000;
/** A saved result is reused for this long */
const FRESH_MS = 30 * DAY;
/** A search still "running" after this long was cut off by a restart */
const STUCK_MS = 15 * 60_000;

const view = (r: TargetSearch) => ({
  id: r.id,
  status: r.status === "RUNNING" && Date.now() - r.startedAt.getTime() > STUCK_MS ? "FAILED" : r.status,
  sector: r.sector || null,
  items: r.items as unknown as TargetItem[],
  finishedAt: r.finishedAt,
  error: r.error,
});

@injectable()
export class TargetService {
  /**
   * Starts a web search, or returns the saved one. It takes a minute or more, so it runs
   * in the background and the app asks for the result with get().
   */
  async start(input: Input, userId: string) {
    const key = { country: input.country, segment: input.segment, sector: input.sector ?? "" };
    const saved = await prisma.targetSearch.findUnique({ where: { country_segment_sector: key } });
    if (saved) {
      const now = view(saved);
      if (now.status === "RUNNING") return now;
      const fresh = saved.finishedAt && Date.now() - saved.finishedAt.getTime() < FRESH_MS;
      if (now.status === "DONE" && fresh && !input.refresh) return now;
    }
    if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, "Target search isn't set up on the server");
    const today = await prisma.targetSearchRun.count({ where: { startedAt: { gt: new Date(Date.now() - DAY) } } });
    if (today >= env.TARGET_SEARCHES_PER_DAY) throw new HttpError(429, "Search limit reached for today");

    const begin = { status: "RUNNING", error: null, startedAt: new Date() };
    const row = await prisma.targetSearch.upsert({ where: { country_segment_sector: key }, update: begin, create: { ...key, ...begin } });
    await prisma.targetSearchRun.create({ data: { userId } });
    void this.run(row.id, input.country, input.segment, input.sector);
    return view(row);
  }

  async get(id: string) {
    const row = await prisma.targetSearch.findUnique({ where: { id } });
    if (!row) throw new HttpError(404, "Search not found");
    return view(row);
  }

  private async run(id: string, country: string, segment: Segment, sector: Sector | null) {
    try {
      const found = cleanItems(await this.ask(buildPrompt(country, segment, sector), country), country, SEGMENT_INFO[segment].limit);
      const items = await confirmContacts(found);
      await prisma.targetSearch.update({ where: { id }, data: { status: "DONE", items: items as object[], finishedAt: new Date() } });
    } catch (e) {
      // The previous results, if any, stay saved. The reason goes to the server log only.
      console.error("Target search failed:", e instanceof Error ? e.message : e);
      const error = e instanceof Anthropic.AuthenticationError ? "key" : e instanceof Anthropic.APIError && e.status === 400 && /credit|billing/i.test(e.message) ? "credit" : "failed";
      await prisma.targetSearch.update({ where: { id }, data: { status: "FAILED", error } }).catch(() => {});
    }
  }

  /** Claude with web search. Returns the JSON object it wrote. */
  private async ask(prompt: string, country: string): Promise<unknown> {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2 });
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: prompt }];
    for (let turn = 0; turn < 5; turn++) {
      // Streamed, because a long search would otherwise hit the connection timeout
      const reply = await client.messages
        .stream({
          model: env.ANTHROPIC_MODEL,
          max_tokens: 32_000,
          messages,
          tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 15, user_location: { type: "approximate", country } }],
          output_config: { format: { type: "json_schema", schema: RESULT_SCHEMA } },
        })
        .finalMessage();
      if (reply.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: reply.content });
        continue;
      }
      if (reply.stop_reason !== "end_turn") throw new Error(`Stopped early: ${reply.stop_reason}`);
      // With web search on, the JSON is the last text block
      const text = reply.content.filter((b): b is Anthropic.TextBlock => b.type === "text").at(-1)?.text ?? "";
      return JSON.parse(text);
    }
    throw new Error("The search took too many turns");
  }
}

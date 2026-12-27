import Anthropic from "@anthropic-ai/sdk";
import { env } from "../config/env";
import { countUse } from "./usage";

/** Why a Claude request didn't work, in codes the app can explain */
export type ClaudeProblem = "nokey" | "key" | "credit" | "websearch" | "model" | "busy" | "toolong" | "refused" | "failed";
export class ClaudeError extends Error {
  constructor(public code: ClaudeProblem, public detail: string) {
    super(`${code}: ${detail}`);
  }
}

/** Safe to show: never contains a key */
const clean = (v: string) => v.replace(/sk-[A-Za-z0-9_-]+/g, "[key]").replace(/\s+/g, " ").slice(0, 220);

export function explain(e: unknown): ClaudeError {
  if (e instanceof ClaudeError) return e;
  const text = clean(e instanceof Error ? e.message : String(e));
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new ClaudeError("key", text);
  if (e instanceof Anthropic.APIError && /credit|billing/i.test(e.message)) return new ClaudeError("credit", text);
  if (e instanceof Anthropic.APIError && /web.?search/i.test(e.message) && /enabled|disabled|allow/i.test(e.message)) return new ClaudeError("websearch", text);
  if (e instanceof Anthropic.NotFoundError) return new ClaudeError("model", text);
  if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && e.status === 529)) return new ClaudeError("busy", text);
  return new ClaudeError("failed", text);
}

/** The JSON object in a reply, even if there are words or a code fence around it */
export function jsonIn(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const a = text.indexOf("{");
    const b = text.lastIndexOf("}");
    if (a < 0 || b <= a) throw new ClaudeError("failed", "The reply held no data");
    return JSON.parse(text.slice(a, b + 1));
  }
}

type Ask = { content: Anthropic.MessageParam["content"]; schema: Record<string, unknown>; searches?: number; maxTokens?: number };

/**
 * One question to Claude, answered as JSON. With `searches`, it may look things up on the web.
 * No search location is sent: the API refuses countries it doesn't cover, and the question names the country anyway.
 */
export async function askClaude({ content, schema, searches = 0, maxTokens = 32_000 }: Ask): Promise<unknown> {
  if (!env.ANTHROPIC_API_KEY) throw new ClaudeError("nokey", "ANTHROPIC_API_KEY is not set on the server");
  // New accounts have low per-minute limits: wait and try again rather than give up
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 6 });

  const attempt = async (strict: boolean): Promise<unknown> => {
    const extra = strict ? "" : `\n\nReply with only one JSON object that follows this JSON schema, with no other text:\n${JSON.stringify(schema)}`;
    const first: Anthropic.MessageParam["content"] = typeof content === "string" ? content + extra : [...content, ...(extra ? [{ type: "text" as const, text: extra }] : [])];
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: first }];
    let text = "";
    for (let turn = 0; turn < 8; turn++) {
      // Streamed, because a long search would otherwise hit the connection timeout
      const reply = await client.messages
        .stream({
          model: env.ANTHROPIC_MODEL,
          max_tokens: maxTokens,
          messages,
          ...(searches ? { tools: [{ type: "web_search_20250305" as const, name: "web_search" as const, max_uses: searches }] } : {}),
          ...(strict ? { output_config: { format: { type: "json_schema" as const, schema } } } : {}),
        })
        .finalMessage();
      const said = reply.content.filter((b): b is Anthropic.TextBlock => b.type === "text");
      if (reply.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: reply.content });
        continue;
      }
      if (reply.stop_reason === "max_tokens") throw new ClaudeError("toolong", "The answer was cut off");
      if (reply.stop_reason === "refusal") throw new ClaudeError("refused", "Claude declined this search");
      // Strict replies: the JSON is the last text block. Otherwise it can be split over several.
      text = strict ? said.at(-1)?.text ?? "" : said.map((b) => b.text).join("");
      return jsonIn(text);
    }
    throw new ClaudeError("failed", "The search took too many turns");
  };

  await countUse("claude");
  try {
    return await attempt(true);
  } catch (e) {
    const why = explain(e);
    // Refused for its form, or an unreadable answer: ask once more in the plain way
    const again = (e instanceof Anthropic.BadRequestError && why.code === "failed") || e instanceof SyntaxError;
    if (!again) throw why;
    console.warn("Claude: trying without a fixed answer format:", why.detail);
    try {
      return await attempt(false);
    } catch (e2) {
      throw explain(e2);
    }
  }
}

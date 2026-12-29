import type { z } from "zod";
import { env } from "../../config/env";
import { HttpError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { segmentLabel } from "../../validation/targets";
import type { engineericInput } from "../../validation/rules";

/**
 * Hands an installer to Engineeric through the "request access" form it already has for the public.
 * The two systems share no database, key or login: Engineeric gets a request, and a manager there approves it.
 */
const base = () => env.ENGINEERIC_API_URL!.replace(/\/+$/, "").replace(/\/api(\/v1)?$/, "");

type Result = "SENT" | "EXISTS" | "NOT_SET_UP" | "BUSY" | "FAILED";
export async function sendToEngineeric(id: string, input: z.infer<typeof engineericInput>) {
  const lead = await prisma.installer.findUnique({ where: { id } });
  if (!lead || lead.deletedAt) throw new HttpError(404, "Lead not found");
  if (lead.optOut) throw new HttpError(409, "This company asked not to be contacted");
  const reply = async (status: Result) => {
    const ok = status === "SENT" || status === "EXISTS";
    const saved = ok ? await prisma.installer.update({ where: { id }, data: { engineericSentAt: lead.engineericSentAt ?? new Date() } }) : lead;
    return { status, playUrl: env.ENGINEERIC_PLAY_URL ?? null, lead: saved };
  };
  if (!env.ENGINEERIC_API_URL) return reply("NOT_SET_UP");

  // Company facts only: no figures, meeting notes or Dahua points leave this app
  const message = [
    `Company: ${lead.name}`,
    segmentLabel(lead.segment, "en"),
    lead.registeredBusiness && lead.businessRegNo ? `Registration ${lead.businessRegNo}` : "Registration not confirmed",
    lead.area ? `Area: ${lead.area}` : null,
    lead.address ? `Address: ${lead.address.slice(0, 110)}` : null,
    lead.website && lead.website.length <= 60 ? lead.website : null,
    lead.brands.length ? `Brands: ${lead.brands.slice(0, 5).join(", ")}` : null,
    input.note,
  ].filter(Boolean).join(" | ").slice(0, 500);

  let res: Response;
  try {
    res = await fetch(`${base()}/api/v1/invitation-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestedRole: "CONTRACTOR", fullName: input.name, email: input.email, ...(input.phone ? { phone: input.phone } : {}), companyName: lead.name.slice(0, 100), message }),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    console.error("Engineeric:", e instanceof Error ? e.message : e);
    return reply("FAILED");
  }
  if (res.ok) return reply("SENT");
  if (res.status === 409) return reply("EXISTS"); // has an account, or a request is already waiting
  if (res.status === 429) return reply("BUSY");
  console.error("Engineeric answered", res.status, (await res.text().catch(() => "")).slice(0, 300));
  return reply("FAILED");
}

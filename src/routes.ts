import { Router, raw } from "express";
import { container } from "tsyringe";
import { z } from "zod";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { HttpError } from "./lib/errors";
import { accessStatus, requestAccess, requireAdmin, requireAuth } from "./middleware/auth";
import { parse } from "./middleware/validate";
import { PlacesService } from "./domains/places/PlacesService";
import { SyncService, pushBody } from "./domains/sync/SyncService";
import { KpiService } from "./domains/kpi/KpiService";
import { TenderService } from "./domains/tenders/TenderService";
import { TargetService } from "./domains/targets/TargetService";
import { DocumentService } from "./domains/documents/DocumentService";
import { getWebTenders, startWebTenders } from "./domains/tenders/webTenders";
import { getAdvice, startAreaPlan, startBrief } from "./domains/advice/advice";
import { readAccounts, readRegistration } from "./domains/registration/readRegistration";
import { leadsToSort, sortByClaude } from "./domains/kinds/sort";
import { sendToEngineeric } from "./domains/engineeric/engineeric";
import { groupName } from "./domains/groups/groupName";
import { usageView } from "./lib/usage";
import { areaPlanInput, businessSearchInput, country as countryRule, DOC_TYPES, MAX_DOC_BYTES, docUpload, engineericInput, sortLeadsInput, waPreviewInput, kpiProgressInput, pageQuery, placesSearchInput, registerInput, reportEmailsInput, targetSearchInput, tenderSearchInput, userInput, uuid } from "./validation/rules";

export const router = Router();
type Handler = (req: import("express").Request, res: import("express").Response) => Promise<unknown>;
const h = (fn: Handler) => (req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) =>
  fn(req, res).catch(next);

router.get("/health", (_req, res) => res.json({ ok: true }));

/* ---- Joining: open to anyone with a login, and gives no access to data ---- */
router.get("/access", h(async (req, res) => res.json({ status: await accessStatus(req) })));
router.post("/register", h(async (req, res) => res.json({ status: await requestAccess(req, parse(registerInput, req.body)) })));

router.use(requireAuth);

const meView = ({ id, email, name, role, reportEmails }: NonNullable<import("express").Request["user"]>) => ({ id, email, name, role, reportEmails });
router.get("/me", h(async (req, res) => res.json(meView(req.user!))));
router.patch("/me", h(async (req, res) => {
  const { reportEmails } = parse(reportEmailsInput, req.body);
  res.json(meView(await prisma.user.update({ where: { id: req.user!.id }, data: { reportEmails } })));
}));

/* ---- Google Places search ----
 * Each keyword is one paid Google request, so the hourly budget counts keywords, not taps.
 * (Kept in memory: fine for one API instance; move to Redis if you run several.)
 */
const searchBudget = new Map<string, { windowStart: number; used: number }>();
function takeSearchBudget(kind: "places" | "tenders" | "documents" | "businesses" | "sort" | "groups", user: string, cost: number, limit: number) {
  const userId = `${kind}:${user}`;
  const now = Date.now();
  const b = searchBudget.get(userId);
  const fresh = !b || now - b.windowStart > 60 * 60 * 1000;
  const used = fresh ? 0 : b!.used;
  if (used + cost > limit) {
    throw new HttpError(429, "Search limit reached for this hour, try again later");
  }
  searchBudget.set(userId, { windowStart: fresh ? now : b!.windowStart, used: used + cost });
}

router.post("/places/search", h(async (req, res) => {
  const input = parse(placesSearchInput, req.body);
  takeSearchBudget("places", req.user!.id, input.keywords.length, env.PLACES_SEARCH_LIMIT_PER_HOUR);
  const result = await container.resolve(PlacesService).search(input, req.user!.id);
  res.json(result);
}));

/* ---- End users: businesses of the chosen types in one town or region ---- */
router.post("/businesses/search", h(async (req, res) => {
  const input = parse(businessSearchInput, req.body);
  takeSearchBudget("businesses", req.user!.id, 1, 30);
  res.json(await container.resolve(PlacesService).searchBusinesses(input, req.user!.id));
}));

/* ---- Sort saved leads into installers, resellers, computer stores, end users... a batch at a time ---- */
router.post("/leads/sort", h(async (req, res) => {
  const { country } = parse(sortLeadsInput, req.body);
  takeSearchBudget("sort", req.user!.id, 1, 60);
  const { ids, total } = await leadsToSort(country, 100);
  const r = ids.length ? await sortByClaude(ids, 120_000) : { sorted: 0, problem: null };
  res.json({ sorted: r.sorted, left: total - r.sorted, problem: r.problem });
}));

/* ---- Hand an installer to Engineeric (admin only): a request to join, which Engineeric approves ---- */
router.post("/leads/:id/engineeric", requireAdmin, h(async (req, res) => {
  res.json(await sendToEngineeric(parse(uuid, req.params.id), parse(engineericInput, req.body)));
}));

/* ---- The name of a WhatsApp group, from its invite link ---- */
router.post("/wa-groups/preview", h(async (req, res) => {
  const { url } = parse(waPreviewInput, req.body);
  takeSearchBudget("groups", req.user!.id, 1, 120);
  res.json({ name: await groupName(url) });
}));

/* ---- Prepared by Claude in the background: plan for an area, meeting points for a company ---- */
router.post("/plans/area", h(async (req, res) => res.json(await startAreaPlan(parse(areaPlanInput, req.body), req.user!.id))));
router.post("/leads/:id/brief", h(async (req, res) => res.json(await startBrief(parse(uuid, req.params.id), req.user!.id))));
router.get("/advice/:id", h(async (req, res) => res.json(await getAdvice(parse(uuid, req.params.id)))));

/* ---- Tenders: searched live and not stored; the person saves the ones they want as projects ---- */
router.post("/tenders/search", h(async (req, res) => {
  const input = parse(tenderSearchInput, req.body);
  takeSearchBudget("tenders", req.user!.id, 1, env.TENDER_SEARCH_LIMIT_PER_HOUR);
  // Official lists answer now; the wider web search runs on, and the app asks for it by its id
  const web = env.ANTHROPIC_API_KEY
    ? await startWebTenders(input, req.user!.id).catch((e) => {
        if (e instanceof HttpError && e.status === 429) return { id: null, status: "FAILED", items: [], finishedAt: null, error: "limit", detail: null };
        throw e;
      })
    : null;
  const official = await container.resolve(TenderService).search(input).catch((e) => {
    if (!web) throw e;
    return { items: [], webSearch: false, failed: ["Official sources"] };
  });
  res.json({ ...official, web });
}));
router.get("/tenders/search/:id", h(async (req, res) => {
  res.json(await getWebTenders(parse(uuid, req.params.id)));
}));

/* ---- Target search: top companies, government, construction, consultants, private sites ---- */
router.post("/targets/search", h(async (req, res) => {
  res.json(await container.resolve(TargetService).start(parse(targetSearchInput, req.body), req.user!.id));
}));
router.get("/targets/search/:id", h(async (req, res) => {
  res.json(await container.resolve(TargetService).get(parse(uuid, req.params.id)));
}));

/* ---- Paid look-ups used this month ---- */
router.get("/usage", h(async (_req, res) => res.json(await usageView())));

/* ---- Read a registration certificate: returns the details, saves nothing ---- */
router.post("/accounts/read", raw({ type: [...DOC_TYPES], limit: MAX_DOC_BYTES }), h(async (req, res) => {
  const { country } = parse(z.object({ country: countryRule }), req.query);
  takeSearchBudget("documents", req.user!.id, 1, 60);
  res.json(await readAccounts(req.body, country));
}));
router.post("/registration/read", raw({ type: [...DOC_TYPES], limit: MAX_DOC_BYTES }), h(async (req, res) => {
  const { country } = parse(z.object({ country: countryRule }), req.query);
  takeSearchBudget("documents", req.user!.id, 1, 60);
  res.json(await readRegistration(req.body, country));
}));

/* ---- Company documents (registration certificate etc.) ---- */
router.get("/leads/:id/documents", h(async (req, res) => {
  res.json(await container.resolve(DocumentService).list(parse(uuid, req.params.id)));
}));
router.post("/leads/:id/documents", raw({ type: [...DOC_TYPES], limit: MAX_DOC_BYTES }), h(async (req, res) => {
  const doc = await container.resolve(DocumentService).add(parse(uuid, req.params.id), req.user!.id, parse(docUpload, req.query), req.body);
  res.status(201).json(doc);
}));
router.get("/documents/:id/file", h(async (req, res) => {
  const doc = await container.resolve(DocumentService).file(parse(uuid, req.params.id));
  res.setHeader("Content-Type", doc.mime);
  res.setHeader("Content-Disposition", "attachment");
  res.setHeader("Cache-Control", "private, no-store");
  res.end(Buffer.from(doc.data));
}));
router.delete("/documents/:id", h(async (req, res) => {
  await container.resolve(DocumentService).remove(parse(uuid, req.params.id));
  res.json({ ok: true });
}));

/* ---- KPI figures counted from the records themselves ---- */
router.post("/kpis/progress", h(async (req, res) => {
  const ranges = parse(kpiProgressInput, req.body);
  res.json(await container.resolve(KpiService).progress(req.user!.id, ranges));
}));

/* ---- Offline sync ---- */
router.post("/sync/push", h(async (req, res) => {
  const body = parse(pushBody, req.body);
  res.json({ results: await container.resolve(SyncService).push(body, req.user!.id) });
}));
router.get("/sync/pull", h(async (req, res) => {
  const { since } = parse(z.object({ since: z.string().datetime({ offset: true }).optional() }), req.query);
  res.json(await container.resolve(SyncService).pull(since ? new Date(since) : null, req.user!.id));
}));

/* ---- Read-only list (the app normally reads its local copy) ---- */
router.get("/installers", h(async (req, res) => {
  const q = parse(pageQuery, req.query);
  const where = {
    deletedAt: null,
    ...(q.country ? { country: q.country } : {}),
    ...(q.tier ? { tier: q.tier } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.source ? { source: q.source } : {}),
    ...(q.registeredBusiness !== undefined ? { registeredBusiness: q.registeredBusiness } : {}),
    ...(q.dahuaPartner !== undefined ? { dahuaPartner: q.dahuaPartner } : {}),
    ...(q.search ? { name: { contains: q.search, mode: "insensitive" as const } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.installer.findMany({ where, orderBy: { name: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.installer.count({ where }),
  ]);
  res.json({ items, total, page: q.page, pageSize: q.pageSize });
}));

/* ---- Team members (admin only) ---- */
const memberView = { id: true, email: true, name: true, company: true, role: true, active: true, requestedAt: true } as const;
router.get("/users", requireAdmin, h(async (_req, res) => {
  res.json(await prisma.user.findMany({ orderBy: { name: "asc" }, select: memberView }));
}));
router.post("/users", requireAdmin, h(async (req, res) => {
  const input = parse(userInput, req.body);
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw new HttpError(409, "That email is already on the team");
  res.status(201).json(await prisma.user.create({ data: input, select: memberView }));
}));
router.patch("/users/:id", requireAdmin, h(async (req, res) => {
  const id = parse(uuid, req.params.id);
  const { active } = parse(z.object({ active: z.boolean() }), req.body);
  if (id === req.user!.id) throw new HttpError(400, "You can't deactivate yourself");
  if (!(await prisma.user.findUnique({ where: { id } }))) throw new HttpError(404, "Member not found");
  // Approving, declining and removing all settle a waiting request
  res.json(await prisma.user.update({ where: { id }, data: { active, requestedAt: null }, select: memberView }));
}));

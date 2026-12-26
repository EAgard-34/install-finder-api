import type { NextFunction, Request, Response } from "express";
import type { User } from "@prisma/client";
import { firebaseAuth } from "../lib/firebase";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

/** Who is calling, from their Firebase ID token */
async function identify(req: Request) {
  const header = req.header("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new HttpError(401, "Not signed in");
  const decoded = await firebaseAuth.verifyIdToken(token, true).catch(() => {
    throw new HttpError(401, "Session expired, please sign in again");
  });
  return { uid: decoded.uid, email: decoded.email?.toLowerCase() ?? null, verified: decoded.email_verified === true };
}

/**
 * The team member behind a login. A Firebase account is linked to a member by email
 * on first use, and only once Firebase has confirmed the person owns that email.
 */
async function findMember(who: Awaited<ReturnType<typeof identify>>): Promise<User | null> {
  const linked = await prisma.user.findUnique({ where: { firebaseUid: who.uid } });
  if (linked || !who.email || !who.verified) return linked;
  const byEmail = await prisma.user.findUnique({ where: { email: who.email } });
  if (!byEmail || byEmail.firebaseUid) return null;
  return prisma.user.update({ where: { id: byEmail.id }, data: { firebaseUid: who.uid } });
}

/** Everything except the join steps: approved, active members only. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await findMember(await identify(req));
    if (!user || !user.active) throw new HttpError(403, "Your account doesn't have access to this app");
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

export type AccessStatus = "UNVERIFIED" | "NEW" | "PENDING" | "ACTIVE" | "DECLINED";

/** Where someone is in the joining steps. Tells them nothing about anyone else. */
export async function accessStatus(req: Request): Promise<AccessStatus> {
  const who = await identify(req);
  const user = await findMember(who);
  if (user) return user.active ? "ACTIVE" : user.requestedAt ? "PENDING" : "DECLINED";
  return who.verified ? "NEW" : "UNVERIFIED";
}

const MAX_WAITING = 100;

/** Ask to join. Never gives access by itself: the member starts inactive until an admin approves. */
export async function requestAccess(req: Request, input: { name: string; company: string | null }): Promise<AccessStatus> {
  const status = await accessStatus(req);
  if (status !== "NEW") return status;
  const who = await identify(req);
  if ((await prisma.user.count({ where: { active: false, requestedAt: { not: null } } })) >= MAX_WAITING) {
    throw new HttpError(429, "Too many requests are waiting. Try again later.");
  }
  const existing = await prisma.user.findUnique({ where: { email: who.email! } });
  if (existing) throw new HttpError(409, "That email is already in use");
  await prisma.user.create({ data: { ...input, email: who.email!, firebaseUid: who.uid, role: "MEMBER", active: false, requestedAt: new Date() } });
  return "PENDING";
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") return next(new HttpError(403, "Admins only"));
  next();
}

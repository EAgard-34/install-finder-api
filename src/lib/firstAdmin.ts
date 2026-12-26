import { prisma } from "./prisma";
import { userInput } from "../validation/rules";

/**
 * Creates the first admin from SEED_ADMIN_EMAIL and SEED_ADMIN_NAME when the database has no admin yet.
 * Does nothing after that, so changing the variables later can't take over the app.
 */
export async function ensureFirstAdmin() {
  if (await prisma.user.findFirst({ where: { role: "ADMIN" } })) return;
  const input = userInput.safeParse({ email: process.env.SEED_ADMIN_EMAIL, name: process.env.SEED_ADMIN_NAME, role: "ADMIN" });
  if (!input.success) {
    console.warn("No admin yet: set SEED_ADMIN_EMAIL and SEED_ADMIN_NAME, then restart.");
    return;
  }
  await prisma.user.upsert({ where: { email: input.data.email }, update: { role: "ADMIN", active: true }, create: input.data });
  console.log("First admin created");
}

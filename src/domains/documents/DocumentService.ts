import { injectable } from "tsyringe";
import { HttpError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { DOC_TYPES, MAX_DOCS_PER_LEAD, MAX_DOC_BYTES, type DOC_KINDS } from "../../validation/rules";

type Mime = (typeof DOC_TYPES)[number];
const meta = { id: true, installerId: true, kind: true, name: true, mime: true, size: true, createdAt: true } as const;

/** What the file really is, from its first bytes. The name and the sender's claim are not trusted. */
export function sniff(b: Buffer): Mime | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** Company documents, kept in Postgres so the database backups cover them. */
@injectable()
export class DocumentService {
  list(installerId: string) {
    return prisma.leadDocument.findMany({ where: { installerId }, select: meta, orderBy: { createdAt: "desc" } });
  }

  async add(installerId: string, userId: string, info: { kind: (typeof DOC_KINDS)[number]; name: string }, data: unknown) {
    if (!Buffer.isBuffer(data) || data.length === 0) throw new HttpError(400, "No file received");
    if (data.length > MAX_DOC_BYTES) throw new HttpError(413, "File is too big");
    const mime = sniff(data);
    if (!mime) throw new HttpError(415, "Only PDF, JPG, PNG or WebP files");
    const lead = await prisma.installer.findUnique({ where: { id: installerId }, select: { deletedAt: true } });
    if (!lead || lead.deletedAt) throw new HttpError(404, "Lead not found");
    if ((await prisma.leadDocument.count({ where: { installerId } })) >= MAX_DOCS_PER_LEAD) throw new HttpError(409, "Too many documents");
    return prisma.leadDocument.create({ data: { ...info, installerId, mime, size: data.length, data: new Uint8Array(data), uploadedById: userId }, select: meta });
  }

  async file(id: string) {
    const doc = await prisma.leadDocument.findUnique({ where: { id } });
    if (!doc) throw new HttpError(404, "Document not found");
    return doc;
  }

  async remove(id: string) {
    await prisma.leadDocument.deleteMany({ where: { id } });
  }
}

/**
 * Validation rules. The mobile app has an identical copy at
 * mobile/src/validation/rules.ts - keep the two in step.
 * Messages are translation keys ("v.tooShort:2" = key + number) so the app
 * can show them in English, Spanish or French.
 */
import { z } from "zod";
import { COUNTRY_CODES, isValidPhone } from "./countries";
import { PRODUCT_IDS } from "./products";
import { CONTACT_ROLES, KIND_BY, SEARCH_SEGMENTS, SECTORS, SEGMENTS, sectorsFor } from "./targets";
import { BUSINESS_IDS } from "./businesses";
import { regionByName } from "./regions";

export const BRANDS = [
  "Dahua",
  "Hikvision",
  "HiLook",
  "Epcom",
  "Uniview",
  "Ezviz",
  "Imou",
  "Tiandy",
  "Provision-ISR",
  "Milesight",
  "Reolink",
  "TP-Link VIGI",
  "Axis",
  "Hanwha",
  "Bosch",
  "Honeywell",
  "Ajax",
  "DSC",
  "Paradox",
  "HID",
  "Suprema",
  "ZKTeco",
  "Paxton",
  "Akuvox",
  "2N",
  "Ubiquiti",
] as const;

export const TIERS = ["COMMERCIAL", "DOMESTIC", "BOTH", "UNKNOWN"] as const;
export const SOURCES = ["FACEBOOK_LEAD", "GOOGLE_PLACES", "MANUAL"] as const;
export const INSTALLER_STATUSES = [
  "NEW",
  "INVITED",
  "REGISTERED",
  "ATTENDED",
  "FIRST_ORDER",
  "NOT_INTERESTED",
] as const;
export const INVITATION_STATUSES = ["INVITED", "REGISTERED", "ATTENDED", "DECLINED"] as const;
/** How a company's registration was checked */
export const VERIFY_SOURCES = ["REGISTRY_SEARCH", "GOV_SUPPLIER_REG", "CERTIFICATE", "OTHER"] as const;

/** Specifiers: the people who write security into project designs and tenders */
export const SPECIFIER_ROLES = ["SECURITY_CONSULTANT", "MEP_ENGINEER", "ELECTRICAL_ENGINEER", "ARCHITECT", "PROJECT_MANAGER", "DEVELOPER", "PROCUREMENT", "OTHER"] as const;
/** Relationship with a specifier: identified -> met -> presented -> Dahua in their spec template */
export const SPECIFIER_STAGES = ["IDENTIFIED", "MET", "PRESENTED", "SPEC_TEMPLATE"] as const;

/** Project pipeline, from design (best time to get specified) to the result */
export const PROJECT_STAGES = ["DESIGN", "SPEC_IN", "TENDER", "BID", "AWARDED", "WON", "LOST"] as const;
export const PROJECT_SIZES = ["LARGE", "MEDIUM", "SMALL"] as const;
export const PROJECT_SOURCES = ["PUBLIC_TENDER", "PRIVATE", "REFERRAL", "OTHER"] as const;
/** Days an SI's deal registration protects them on a project */
export const PROTECTION_DAYS = { min: 30, max: 365, default: 90 } as const;
export const MAX_KEYWORDS_PER_SEARCH = 8;

/** E.164: + then 7-15 digits. The country-specific check runs on the whole object. */
export const E164_REGEX = /^\+\d{7,15}$/;
/** Letters (incl. accents), digits, spaces and common business-name punctuation */
export const NAME_REGEX = /^[\p{L}\p{N} &.,'()\/\-]+$/u;
/** A name from Google or a web page, made to fit NAME_REGEX so it can be edited and synced */
export const cleanName = (v: string) =>
  v.replace(/[’`´]/g, "'").replace(/[–—|:]/g, "-").replace(/\+/g, " ").replace(/@/g, " at ").replace(/[^\p{L}\p{N} &.,'()/\-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 120).trim();
/** Free text: no control characters or angle brackets */
export const TEXT_REGEX = /^[^<>\u0000-\u0008\u000B\u000C\u000E-\u001F]*$/;
export const CHECKIN_CODE_REGEX = /^[A-HJ-NP-Z2-9]{8}$/;
/** Company registration number: letters, digits, space, / - . (2-30 characters) */
export const REG_NO_REGEX = /^[A-Za-z0-9][A-Za-z0-9 \/.\-()]{1,29}$/;
/** Placeholders allowed in a promo message */
export const PROMO_PLACEHOLDERS = ["{{name}}"] as const;
const SOCIAL_HOSTS = ["facebook.com", "fb.com", "m.facebook.com", "instagram.com"];

const trimmed = (min: number, max: number) =>
  z
    .string({ invalid_type_error: "v.notText" })
    .trim()
    .min(min, `v.tooShort:${min}`)
    .max(max, `v.tooLong:${max}`);

export const uuid = z.string().uuid("v.invalid");
export const country = z.enum(COUNTRY_CODES, { errorMap: () => ({ message: "v.country" }) });

const e164 = z.string().trim().regex(E164_REGEX, "v.phone");
const optionalPhone = z
  .union([e164, z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const installerName = trimmed(2, 120).regex(NAME_REGEX, "v.badChars");

export const email = z.string().trim().toLowerCase().max(254, "v.tooLong:254").email("v.email");
export const optionalEmail = z
  .union([email, z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

const httpUrl = z
  .string()
  .trim()
  .max(2048, "v.tooLong:2048")
  .url("v.link")
  .refine((v) => /^https?:\/\//i.test(v), "v.link");

export const optionalWebsite = z
  .union([httpUrl, z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const optionalSocialUrl = z
  .union([
    httpUrl.refine((v) => {
      try {
        const host = new URL(v).hostname.replace(/^www\./, "").toLowerCase();
        return SOCIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
      } catch {
        return false;
      }
    }, "v.social"),
    z.literal(""),
  ])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const optionalText = (max: number) =>
  z
    .union([trimmed(1, max).regex(TEXT_REGEX, "v.badChars"), z.literal("")])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

/** Like optionalText, but left out stays left out, so an older copy of the app does not blank it */
const keepText = (max: number) =>
  z
    .union([trimmed(1, max).regex(TEXT_REGEX, "v.badChars"), z.literal("")])
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null));

/** Town / parish / district: free text so every country works */
export const optionalArea = z
  .union([trimmed(2, 60).regex(NAME_REGEX, "v.badChars"), z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const isoDate = z.string().datetime({ offset: true, message: "v.date" });

/** People at a company, ministry or site. At least a name, an email or a phone. */
export const MAX_CONTACTS = 8;
const contactPersonName = z
  .union([trimmed(2, 80).regex(/^[\p{L} .,'’()\-]+$/u, "v.badChars"), z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
export const contactInput = z
  .object({
    role: z.enum(CONTACT_ROLES),
    name: contactPersonName,
    email: optionalEmail,
    phone: optionalPhone,
    /** Extension: 1-6 digits */
    ext: z
      .union([z.string().trim().regex(/^\d{1,6}$/, "v.ext"), z.literal("")])
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    /** The web search found this name or email on the page it came from */
    confirmed: z.boolean().default(false),
  })
  .refine((c) => c.name || c.email || c.phone, { message: "v.contactEmpty", path: ["name"] });
export type Contact = z.infer<typeof contactInput>;

/* ---- Meeting sheet of a company: figures from its returns, and the points to make ---- */
export const STAGES = ["NEW", "CONTACTED", "INTERESTED", "MEETING", "PROPOSAL", "WON", "LOST"] as const;
export const MAX_POINTS = 12;
export const point = trimmed(3, 300).regex(TEXT_REGEX, "v.badChars");
const points = z.array(point).max(MAX_POINTS, `v.max:${MAX_POINTS}`).default([]);
/** Whole amounts of money. Only a profit can be negative (a loss). */
const money = (min: number) => z.number({ invalid_type_error: "v.number" }).int("v.wholeNumber").min(min, `v.min:${min}`).max(1e12, "v.max:1000000000000").nullable().default(null);
/** A real calendar day, not in the future */
export const pastDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "v.date")
  .refine((v) => { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= "1800-01-01"; }, "v.date")
  .refine((v) => new Date(`${v}T00:00:00Z`).getTime() <= Date.now(), "v.notFuture");
const day = z.union([pastDay, z.literal("")]).nullable().default(null).transform((v) => v || null);
export const companyProfile = z.object({
  registeredOn: day,
  companyType: optionalText(80),
  /** From the latest annual return or accounts */
  year: z.number({ invalid_type_error: "v.number" }).int("v.wholeNumber").min(1980, "v.min:1980").max(2100, "v.max:2100").nullable().default(null),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "v.currency").nullable().default(null),
  revenue: money(0),
  profit: money(-1e12),
  assets: money(0),
  employees: z.number({ invalid_type_error: "v.number" }).int("v.wholeNumber").min(0, "v.min:0").max(100_000, "v.max:100000").nullable().default(null),
  overview: optionalText(800),
  strengths: points,
  reasons: points,
  questions: points,
  watch: points,
  meetingNotes: optionalText(2000),
  /** When Claude last prepared the points */
  briefAt: isoDate.nullable().default(null),
});
export type CompanyProfile = z.infer<typeof companyProfile>;

export const installerInput = z
  .object({
    id: uuid,
    country,
    name: installerName,
    phone: optionalPhone,
    whatsapp: optionalPhone,
    email: optionalEmail,
    website: optionalWebsite,
    facebookUrl: optionalSocialUrl,
    address: optionalText(250),
    area: optionalArea,
    tier: z.enum(TIERS).default("UNKNOWN"),
    brands: z.array(z.enum(BRANDS)).max(BRANDS.length).default([]),
    status: z.enum(INSTALLER_STATUSES).default("NEW"),
    notes: optionalText(1000),
    optOut: z.boolean().default(false),
    // Badges: legally registered business (with its registration number) and Dahua partner
    registeredBusiness: z.boolean().default(false),
    businessRegNo: z
      .union([z.string().trim().toUpperCase().regex(REG_NO_REGEX, "v.regNo"), z.literal("")])
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    dahuaPartner: z.boolean().default(false),
    // Who/when/how the registration was checked (optional)
    businessVerifiedAt: isoDate.optional().nullable(),
    businessVerifiedSource: z.enum(VERIFY_SOURCES).optional().nullable(),
    // Optional without defaults: an older copy of the app that doesn't know these must not blank them
    segment: z.enum(SEGMENTS).optional(),
    sector: z.enum(SECTORS).optional().nullable(),
    kindBy: z.enum(KIND_BY).optional().nullable(),
    contacts: z.array(contactInput).max(MAX_CONTACTS, `v.contactsMax:${MAX_CONTACTS}`).optional(),
    sourceUrls: z.array(httpUrl).max(5).optional(),
    researchedAt: isoDate.optional().nullable(),
    siSignedAt: isoDate.optional().nullable(),
    /** Only counts when locked: otherwise the server picks the nearest distributor */
    distributorId: uuid.optional().nullable(),
    distributorLocked: z.boolean().optional(),
    /** The "target SI" badge: when it was given */
    siTargetAt: isoDate.optional().nullable(),
    /** How far the talks are (end users and target SIs) */
    stage: z.enum(STAGES).optional().nullable(),
    /** What the person needs to know before a meeting */
    profile: companyProfile.optional().nullable(),
    /** End user passed on to this installer */
    handedToId: uuid.optional().nullable(),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.siSignedAt && !v.registeredBusiness) ctx.addIssue({ code: "custom", path: ["siSignedAt"], message: "v.signNeedsRegistered" });
    if (v.siSignedAt && new Date(v.siSignedAt).getTime() > Date.now() + 5 * 60_000) ctx.addIssue({ code: "custom", path: ["siSignedAt"], message: "v.notFuture" });
    v.contacts?.forEach((c, i) => {
      if (c.phone && !isValidPhone(c.phone, v.country)) ctx.addIssue({ code: "custom", path: ["contacts", i, "phone"], message: "v.phoneCountry" });
    });
    if (v.businessVerifiedAt && !v.businessVerifiedSource) {
      ctx.addIssue({ code: "custom", path: ["businessVerifiedSource"], message: "v.verifySourceRequired" });
    }
    if (v.businessVerifiedAt && new Date(v.businessVerifiedAt).getTime() > Date.now() + 5 * 60_000) {
      ctx.addIssue({ code: "custom", path: ["businessVerifiedAt"], message: "v.notFuture" });
    }
    if (v.registeredBusiness && !v.businessRegNo) {
      ctx.addIssue({ code: "custom", path: ["businessRegNo"], message: "v.regNoRequired" });
    }
    // Phone must belong to the chosen country (right area code / length)
    for (const key of ["phone", "whatsapp"] as const) {
      const p = v[key];
      if (p && !isValidPhone(p, v.country)) ctx.addIssue({ code: "custom", path: [key], message: "v.phoneCountry" });
    }
  });
export type InstallerInput = z.infer<typeof installerInput>;

export const trainingInput = z
  .object({
    id: uuid,
    country,
    title: trimmed(3, 120).regex(TEXT_REGEX, "v.badChars"),
    venue: trimmed(3, 200).regex(TEXT_REGEX, "v.badChars"),
    startsAt: isoDate,
    endsAt: isoDate,
    capacity: z
      .number({ invalid_type_error: "v.number" })
      .int("v.wholeNumber")
      .min(1, "v.min:1")
      .max(500, "v.max:500"),
    notes: optionalText(1000),
    updatedAt: isoDate,
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: "v.endAfterStart",
    path: ["endsAt"],
  })
  .refine((v) => new Date(v.endsAt).getTime() - new Date(v.startsAt).getTime() <= 12 * 3600_000, {
    message: "v.max12h",
    path: ["endsAt"],
  });
export type TrainingInput = z.infer<typeof trainingInput>;

export const invitationInput = z.object({
  id: uuid,
  installerId: uuid,
  sessionId: uuid,
  status: z.enum(INVITATION_STATUSES).default("INVITED"),
  checkInCode: z.string().regex(CHECKIN_CODE_REGEX, "v.code"),
  invitedAt: isoDate.optional().nullable(),
  registeredAt: isoDate.optional().nullable(),
  attendedAt: isoDate.optional().nullable(),
  updatedAt: isoDate,
});
export type InvitationInput = z.infer<typeof invitationInput>;

export const promotionInput = z.object({
  id: uuid,
  country,
  title: trimmed(3, 80).regex(TEXT_REGEX, "v.badChars"),
  // Plain text that goes into WhatsApp; {{name}} becomes the installer's name
  message: trimmed(10, 1000)
    .regex(TEXT_REGEX, "v.badChars")
    .refine((m) => (m.match(/\{\{[^}]*\}\}/g) ?? []).every((p) => (PROMO_PLACEHOLDERS as readonly string[]).includes(p)), "v.placeholder"),
  updatedAt: isoDate,
});
export type PromotionInput = z.infer<typeof promotionInput>;

/** Log of who a promo was opened in WhatsApp for, so a broadcast never repeats someone */
export const promoSendInput = z.object({
  id: uuid,
  promotionId: uuid,
  installerId: uuid,
  sentAt: isoDate,
  updatedAt: isoDate,
});

/** A distributor installer lists are sent to (per country) */
export const distributorInput = z
  .object({
    id: uuid,
    country,
    name: installerName,
    contactName: z
      .union([trimmed(2, 80).regex(/^[\p{L} .'\-]+$/u, "v.badChars"), z.literal("")])
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    whatsapp: optionalPhone,
    email: optionalEmail,
    /** Used to find the installers nearest to it */
    address: keepText(250),
    area: keepText(60),
    notes: optionalText(500),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.whatsapp && !isValidPhone(v.whatsapp, v.country)) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "v.phoneCountry" });
    }
  });
export type DistributorInput = z.infer<typeof distributorInput>;

const optionalPersonName = z
  .union([trimmed(2, 80).regex(/^[\p{L} .'\-]+$/u, "v.badChars"), z.literal("")])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const specifierInput = z
  .object({
    id: uuid,
    country,
    firm: installerName,
    contactName: optionalPersonName,
    jobTitle: optionalText(80),
    role: z.enum(SPECIFIER_ROLES).default("SECURITY_CONSULTANT"),
    stage: z.enum(SPECIFIER_STAGES).default("IDENTIFIED"),
    phone: optionalPhone,
    email: optionalEmail,
    website: optionalWebsite,
    notes: optionalText(1000),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.phone && !isValidPhone(v.phone, v.country)) ctx.addIssue({ code: "custom", path: ["phone"], message: "v.phoneCountry" });
  });
export type SpecifierInput = z.infer<typeof specifierInput>;

const STAGE_ORDER = ["DESIGN", "SPEC_IN", "TENDER", "BID", "AWARDED", "WON", "LOST"];

export const projectInput = z
  .object({
    id: uuid,
    country,
    name: trimmed(3, 120).regex(TEXT_REGEX, "v.badChars"),
    client: optionalText(120),
    location: optionalArea,
    source: z.enum(PROJECT_SOURCES).default("PRIVATE"),
    tenderRef: z
      .union([trimmed(2, 60).regex(/^[A-Za-z0-9 \/.\-_#()]+$/, "v.badChars"), z.literal("")])
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    tenderUrl: optionalWebsite,
    closingDate: isoDate.optional().nullable(),
    size: z.enum(PROJECT_SIZES).default("MEDIUM"),
    // Estimated security value in US$, whole dollars, no negatives
    estValueUsd: z
      .number({ invalid_type_error: "v.number" })
      .int("v.wholeNumber")
      .min(0, "v.min:0")
      .max(1_000_000_000, "v.max:1000000000")
      .optional()
      .nullable(),
    stage: z.enum(PROJECT_STAGES).default("DESIGN"),
    specifierId: uuid.optional().nullable(),
    // Deal registration: one SI per project, buying through one of the distributors
    siInstallerId: uuid.optional().nullable(),
    distributorId: uuid.optional().nullable(),
    handedOffAt: isoDate.optional().nullable(),
    protectedUntil: isoDate.optional().nullable(),
    // Opportunity registered on Dahua's own platform (done there by hand, recorded here)
    oppRegisteredAt: isoDate.optional().nullable(),
    oppRef: z
      .union([trimmed(2, 60).regex(/^[A-Za-z0-9 \/.\-_#()]+$/, "v.badChars"), z.literal("")])
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v ? v : null)),
    lostReason: optionalText(300),
    notes: optionalText(2000),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.handedOffAt && (!v.siInstallerId || !v.distributorId)) {
      ctx.addIssue({ code: "custom", path: ["siInstallerId"], message: "v.handoffNeedsSiAndDistributor" });
    }
    if (v.protectedUntil && v.handedOffAt) {
      const days = (new Date(v.protectedUntil).getTime() - new Date(v.handedOffAt).getTime()) / 86_400_000;
      if (days < PROTECTION_DAYS.min - 1 || days > PROTECTION_DAYS.max + 1) {
        ctx.addIssue({ code: "custom", path: ["protectedUntil"], message: `v.protectionRange:${PROTECTION_DAYS.max}` });
      }
    }
    if (v.oppRegisteredAt && !v.estValueUsd) ctx.addIssue({ code: "custom", path: ["estValueUsd"], message: "v.oppNeedsValue" });
    if (v.stage === "LOST" && !v.lostReason) ctx.addIssue({ code: "custom", path: ["lostReason"], message: "v.lostReasonRequired" });
    if (v.source === "PUBLIC_TENDER" && STAGE_ORDER.indexOf(v.stage) >= STAGE_ORDER.indexOf("TENDER") && !v.tenderRef && !v.tenderUrl) {
      ctx.addIssue({ code: "custom", path: ["tenderRef"], message: "v.tenderRefRequired" });
    }
  });
export type ProjectInput = z.infer<typeof projectInput>;

/* ------------------------------ Work hub ------------------------------ */
export const ACTIVITY_TYPES = ["MEETING", "SITE_VISIT", "CALL", "FOLLOW_UP", "MESSAGE", "EMAIL", "TASK"] as const;
export const ACTIVITY_STATUSES = ["OPEN", "DONE", "CANCELLED"] as const;
export const REMIND_MINUTES = [0, 15, 30, 60, 1440] as const;

export const KPI_METRICS = [
  "SI_SIGNED",
  "VALUE_REGISTERED_USD",
  "INSTALLERS_ADDED",
  "INSTALLERS_VERIFIED",
  "MEETINGS",
  "FOLLOW_UPS",
  "TRAININGS_HELD",
  "INSTALLERS_TRAINED",
  "PROJECTS_ADDED",
  "PROJECTS_SPECIFIED",
  "PROJECTS_WON",
  "VALUE_WON_USD",
  "CUSTOM",
] as const;
export const KPI_PERIODS = ["MONTH", "QUARTER", "YEAR"] as const;
/** "2027-03" (month), "2027-Q1" (quarter) or "2027" (year) */
export const PERIOD_KEY_REGEX = /^20\d{2}(-(0[1-9]|1[0-2])|-Q[1-4])?$/;

const optionalId = uuid.optional().nullable().transform((v) => v ?? null);

export const activityInput = z
  .object({
    id: uuid,
    country,
    type: z.enum(ACTIVITY_TYPES),
    title: trimmed(2, 120).regex(TEXT_REGEX, "v.badChars"),
    startsAt: isoDate,
    remindMinutes: z
      .number({ invalid_type_error: "v.number" })
      .refine((n) => (REMIND_MINUTES as readonly number[]).includes(n), "v.invalid")
      .optional()
      .nullable()
      .transform((v) => v ?? null),
    status: z.enum(ACTIVITY_STATUSES).default("OPEN"),
    location: optionalText(200),
    installerId: optionalId,
    projectId: optionalId,
    specifierId: optionalId,
    waGroupId: optionalId,
    /** WhatsApp or email text prepared in advance */
    message: optionalText(1000),
    notes: optionalText(1000),
    outcome: optionalText(1000),
    completedAt: isoDate.optional().nullable().transform((v) => v ?? null),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.type === "MESSAGE" && !v.message) ctx.addIssue({ code: "custom", path: ["message"], message: "v.messageRequired" });
    if (v.status === "DONE" && !v.completedAt) ctx.addIssue({ code: "custom", path: ["completedAt"], message: "v.date" });
    if (v.completedAt && new Date(v.completedAt).getTime() > Date.now() + 5 * 60_000) {
      ctx.addIssue({ code: "custom", path: ["completedAt"], message: "v.notFuture" });
    }
  });
export type ActivityInput = z.infer<typeof activityInput>;

const wholeNumber = (min: number) =>
  z
    .number({ invalid_type_error: "v.number" })
    .int("v.wholeNumber")
    .min(min, `v.min:${min}`)
    .max(1_000_000_000, "v.max:1000000000");

export const kpiInput = z
  .object({
    id: uuid,
    metric: z.enum(KPI_METRICS),
    period: z.enum(KPI_PERIODS),
    target: wholeNumber(1),
    /** Only for CUSTOM: its name, and the figure typed in for one period */
    name: optionalText(60),
    manualValue: wholeNumber(0).optional().nullable().transform((v) => v ?? null),
    manualPeriod: z.string().regex(PERIOD_KEY_REGEX, "v.invalid").optional().nullable().transform((v) => v ?? null),
    updatedAt: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.metric === "CUSTOM" && !v.name) ctx.addIssue({ code: "custom", path: ["name"], message: "v.nameRequired" });
  });
export type KpiInput = z.infer<typeof kpiInput>;

/** A WhatsApp group shortcut: opens the group from its invite link */
export const WA_INVITE_REGEX = /^https:\/\/chat\.whatsapp\.com\/(invite\/)?[A-Za-z0-9_-]{10,64}(\?[A-Za-z0-9_=&-]{0,60})?$/;
/** Only WhatsApp's own invite links, so the server never opens anything else */
export const waPreviewInput = z.object({ url: z.string().trim().regex(WA_INVITE_REGEX, "v.waInvite") });

export const sortLeadsInput = z.object({ country });

/** Sending an installer to Engineeric. Their form takes plain letters in names, so accents are dropped. */
export const engineericInput = z.object({
  name: trimmed(2, 100).transform((v) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'")).pipe(z.string().regex(/^[A-Za-z][A-Za-z '.-]*$/, "v.lettersOnly")),
  email: email.pipe(z.string().max(120, "v.tooLong:120")),
  phone: optionalPhone,
  note: optionalText(150),
});

export const waGroupInput = z.object({
  id: uuid,
  name: trimmed(2, 100).regex(TEXT_REGEX, "v.badChars"),
  inviteUrl: z
    .union([z.string().trim().regex(WA_INVITE_REGEX, "v.waInvite"), z.literal("")])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  notes: optionalText(300),
  updatedAt: isoDate,
});
export type WaGroupInput = z.infer<typeof waGroupInput>;

const range = z
  .object({ from: isoDate, to: isoDate })
  .refine((r) => new Date(r.to) > new Date(r.from) && new Date(r.to).getTime() - new Date(r.from).getTime() <= 367 * 86_400_000, "v.date");
/** The phone sends its own month / quarter / year boundaries, so they follow its time zone */
export const kpiProgressInput = z.object({ MONTH: range, QUARTER: range, YEAR: range });

export const TENDER_AGES = ["WEEK", "MONTH", "YEAR"] as const;
export const MAX_TENDER_TOPICS = 5;
export const tenderSearchInput = z.object({
  country,
  /** Product lines from the drop-down; none = all security equipment */
  topics: z.array(z.enum(PRODUCT_IDS)).max(MAX_TENDER_TOPICS, `v.keywordsMax:${MAX_TENDER_TOPICS}`).default([]),
  age: z.enum(TENDER_AGES).default("MONTH"),
  /** Extra word(s) to narrow the search, e.g. "hospital" */
  keyword: z
    .union([trimmed(2, 60).regex(NAME_REGEX, "v.badChars"), z.literal("")])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const keyword = trimmed(2, 60).regex(NAME_REGEX, "v.badChars");

/** One keyword can page through results; several keywords fetch the first page of each. */
export const placesSearchInput = z
  .object({
    country,
    area: optionalArea,
    keywords: z
      .array(keyword)
      .min(1, "v.keywordsMin")
      .max(MAX_KEYWORDS_PER_SEARCH, `v.keywordsMax:${MAX_KEYWORDS_PER_SEARCH}`),
    /** The person agreed to pay for searches past the free monthly ones */
    allowPaid: z.boolean().default(false),
    pageToken: z.string().trim().max(1024).regex(/^[A-Za-z0-9_\-=]+$/, "v.invalid").optional(),
  })
  .refine((v) => !v.pageToken || v.keywords.length === 1, { message: "v.invalid", path: ["pageToken"] });

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(60).regex(TEXT_REGEX).optional(),
  country: country.optional(),
  tier: z.enum(TIERS).optional(),
  status: z.enum(INSTALLER_STATUSES).optional(),
  source: z.enum(SOURCES).optional(),
  registeredBusiness: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  dahuaPartner: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

export const personName = trimmed(2, 80).regex(/^[\p{L} .'’\-]+$/u, "v.badChars");
export const userInput = z.object({
  email,
  name: personName,
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

/** Asking to join: an admin approves it before the person can see anything */
export const registerInput = z.object({
  name: personName,
  company: z
    .union([installerName, z.literal("")])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

/** New passwords: 8-128 characters with at least one letter and one number */
export const newPassword = z
  .string()
  .min(8, "v.tooShort:8")
  .max(128, "v.tooLong:128")
  .regex(/^(?=.*\p{L})(?=.*\d).*$/u, "v.password");

export const MAX_REPORT_EMAILS = 5;
export const reportEmailsInput = z.object({
  reportEmails: z
    .array(email)
    .max(MAX_REPORT_EMAILS, `v.emailsMax:${MAX_REPORT_EMAILS}`)
    .transform((list) => [...new Set(list)]),
});

/* ------------------------------ Target search and documents ------------------------------ */
export const targetSearchInput = z
  .object({
    country,
    segment: z.enum(SEGMENTS).refine((s) => SEARCH_SEGMENTS.includes(s), "v.invalid"),
    sector: z.enum(SECTORS).optional().nullable().transform((v) => v ?? null),
    /** true = search the web again even if there is a recent saved result */
    refresh: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const allowed = sectorsFor(v.segment);
    if (allowed.length ? !allowed.some((s) => s.id === v.sector) : v.sector !== null) ctx.addIssue({ code: "custom", path: ["sector"], message: "v.sector" });
  });

export const DOC_KINDS = ["REGISTRATION", "ACCOUNTS", "TAX", "INSURANCE", "OTHER"] as const;
export const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const MAX_DOCS_PER_LEAD = 10;
/** File names: letters, numbers, spaces and . _ - ( ) */
export const docUpload = z.object({
  kind: z.enum(DOC_KINDS),
  name: trimmed(1, 100).regex(/^[\p{L}\p{N} ._()\-]+$/u, "v.badChars"),
});

/** What was read from a registration document, after the person has checked it */
export const registrationInput = z.object({
  name: installerName,
  regNo: z.string().trim().toUpperCase().regex(REG_NO_REGEX, "v.regNo"),
  address: optionalText(250),
  registeredOn: day,
  owner: contactPersonName,
  email: optionalEmail,
});

/** Annual return or accounts, after the person has checked the figures */
export const accountsInput = companyProfile.pick({ year: true, currency: true, revenue: true, profit: true, assets: true, employees: true }).extend({ year: z.number({ invalid_type_error: "v.number" }).int("v.wholeNumber").min(1980, "v.min:1980").max(2100, "v.max:2100") });

/* ---- End users by area ---- */
export const MAX_TYPES_PER_SCAN = 8;
/** One Google search per type of business and town */
export const MAX_SEARCHES_PER_SCAN = 60;
const place = { country, region: z.string().max(60), town: z.string().max(60).nullable().default(null) };
const realPlace = (v: { country: string; region: string; town: string | null }, ctx: z.RefinementCtx) => {
  const r = regionByName(v.country, v.region);
  if (!r) ctx.addIssue({ code: "custom", path: ["region"], message: "v.invalid" });
  else if (v.town && !r.towns.includes(v.town)) ctx.addIssue({ code: "custom", path: ["town"], message: "v.invalid" });
};
export const businessSearchInput = z
  .object({ ...place, types: z.array(z.enum(BUSINESS_IDS)).min(1, "v.required").max(MAX_TYPES_PER_SCAN, `v.max:${MAX_TYPES_PER_SCAN}`), allowPaid: z.boolean().default(false) })
  .superRefine((v, ctx) => {
    realPlace(v, ctx);
    if (new Set(v.types).size * (v.town ? 1 : regionByName(v.country, v.region)?.towns.length ?? 0) > MAX_SEARCHES_PER_SCAN) ctx.addIssue({ code: "custom", path: ["types"], message: `v.max:${MAX_SEARCHES_PER_SCAN}` });
  });
export const areaPlanInput = z.object({ ...place, refresh: z.boolean().default(false) }).superRefine(realPlace);

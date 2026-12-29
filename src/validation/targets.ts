/**
 * Who the app can look for: security companies, government, construction, consultants, private sites.
 * The mobile app has an identical copy at mobile/src/validation/targets.ts - keep the two in step.
 * `ask` tells the web search what counts; `limit` is the most results per search.
 */
import { BUSINESS_TYPES, type BusinessType } from "./businesses";

type Text3 = { en: string; es: string; fr: string };

export const CONTACT_ROLES = ["OWNER", "MANAGER", "ENGINEER", "CONSULTANT", "MINISTER", "PERMANENT_SECRETARY", "PROCUREMENT_OFFICER", "SECURITY_MANAGER", "OTHER"] as const;
export type ContactRole = (typeof CONTACT_ROLES)[number];

export const SEGMENTS = ["INSTALLER", "TOP_SI", "RESELLER", "COMPUTER_STORE", "DISTRIBUTOR", "END_USER", "GOVERNMENT", "CONSTRUCTION_MAJOR", "CONSTRUCTION_SMALL", "SECURITY_CONSULTANT", "PROJECT_MANAGEMENT", "QUANTITY_SURVEYOR", "PRIVATE", "OTHER"] as const;
export type Segment = (typeof SEGMENTS)[number];
/** What a person can pick. TOP_SI is only kept so older saved leads still open: a top SI is now an installer with the SI badge. */
export const OPEN_SEGMENTS: readonly Segment[] = SEGMENTS.filter((s) => s !== "TOP_SI");
/** Kinds found by the organisation search */
export const SEARCH_SEGMENTS: readonly Segment[] = OPEN_SEGMENTS.filter((s) => !["INSTALLER", "RESELLER", "COMPUTER_STORE", "DISTRIBUTOR", "END_USER", "OTHER"].includes(s));
/** The trade: they buy Dahua equipment, so they get trainings, promos and the nearest distributor */
export const SECURITY_SEGMENTS: readonly Segment[] = ["INSTALLER", "TOP_SI", "RESELLER", "COMPUTER_STORE"];
/** Who worked out the type: AUTO from words in the name, AI by Claude, HAND by a person (never changed again) */
export const KIND_BY = ["AUTO", "AI", "HAND"] as const;

type SegmentInfo = { label: Text3; roles: readonly ContactRole[]; limit: number; sectors: "GOV" | "PRIVATE" | "BUSINESS" | null; ask: string };
export const SEGMENT_INFO: Record<Segment, SegmentInfo> = {
  INSTALLER: {
    label: { en: "Installers and SIs", es: "Instaladores e integradores", fr: "Installateurs et intégrateurs" },
    roles: [],
    limit: 0,
    sectors: null,
    ask: "small and medium security installers",
  },
  TOP_SI: {
    label: { en: "Top 30 security companies", es: "Las 30 mejores empresas de seguridad", fr: "Top 30 des entreprises de sécurité" },
    roles: ["OWNER"],
    limit: 30,
    sectors: null,
    ask: "the leading electronic security companies and system integrators (CCTV, access control, alarms, low-voltage integration). Leave out companies that only supply guards",
  },
  RESELLER: {
    label: { en: "Resellers and dealers", es: "Revendedores", fr: "Revendeurs" },
    roles: [],
    limit: 0,
    sectors: null,
    ask: "shops and dealers that sell security equipment",
  },
  COMPUTER_STORE: {
    label: { en: "Computer and IT stores", es: "Tiendas de computadoras e informática", fr: "Magasins informatiques" },
    roles: [],
    limit: 0,
    sectors: null,
    ask: "computer, phone and IT stores",
  },
  DISTRIBUTOR: {
    label: { en: "Dahua distributors", es: "Distribuidores Dahua", fr: "Distributeurs Dahua" },
    roles: [],
    limit: 0,
    sectors: null,
    ask: "authorised distributors",
  },
  OTHER: {
    label: { en: "Other (guards, unrelated)", es: "Otros (vigilantes, sin relación)", fr: "Autres (gardiennage, sans rapport)" },
    roles: [],
    limit: 0,
    sectors: null,
    ask: "companies outside the other kinds",
  },
  GOVERNMENT: {
    label: { en: "Government and state enterprises", es: "Gobierno y empresas estatales", fr: "État et entreprises publiques" },
    roles: ["MINISTER", "PERMANENT_SECRETARY", "PROCUREMENT_OFFICER"],
    limit: 8,
    sectors: "GOV",
    ask: "the ministry responsible for the sector FIRST, then the main state enterprises, authorities and agencies in that sector. For the ministry give the current minister, the permanent secretary (or the local equivalent, such as director general or viceminister) and the head of procurement. For a state enterprise use OWNER for its chief executive, plus its head of procurement",
  },
  CONSTRUCTION_MAJOR: {
    label: { en: "Top construction companies", es: "Grandes constructoras", fr: "Grandes entreprises de construction" },
    roles: ["OWNER", "ENGINEER"],
    limit: 20,
    sectors: null,
    ask: "the largest construction and civil engineering contractors, the ones that build high-rises, hospitals, hotels, roads and government projects",
  },
  CONSTRUCTION_SMALL: {
    label: { en: "Small to medium construction companies", es: "Constructoras pequeñas y medianas", fr: "PME de construction" },
    roles: ["OWNER", "ENGINEER"],
    limit: 20,
    sectors: null,
    ask: "small to medium building contractors that do commercial and residential work",
  },
  SECURITY_CONSULTANT: {
    label: { en: "Security consultants", es: "Consultores de seguridad", fr: "Consultants en sécurité" },
    roles: ["CONSULTANT"],
    limit: 15,
    sectors: null,
    ask: "recognised security consultants and security design consultancies (for example ASIS-certified professionals, registered engineers who design security systems). Leave out guard companies and installers",
  },
  PROJECT_MANAGEMENT: {
    label: { en: "Project management companies", es: "Empresas de gerencia de proyectos", fr: "Sociétés de gestion de projets" },
    roles: ["OWNER", "MANAGER"],
    limit: 15,
    sectors: null,
    ask: "project management firms that manage large construction and infrastructure projects",
  },
  QUANTITY_SURVEYOR: {
    label: { en: "Quantity surveyors (QS)", es: "Consultoras de costos (QS)", fr: "Économistes de la construction (QS)" },
    roles: ["OWNER", "MANAGER"],
    limit: 15,
    sectors: null,
    ask: "quantity surveying and construction cost consultancy firms that price projects for contractors and developers",
  },
  PRIVATE: {
    label: { en: "Private sector (100+ cameras)", es: "Sector privado (más de 100 cámaras)", fr: "Secteur privé (100+ caméras)" },
    roles: ["OWNER", "SECURITY_MANAGER", "PROCUREMENT_OFFICER"],
    limit: 20,
    sectors: "PRIVATE",
    ask: "the largest privately owned sites and groups of this type, big enough to need 100 cameras or more. For OWNER give the owner, chief executive or general manager",
  },
  END_USER: {
    label: { en: "End users (businesses)", es: "Usuarios finales (negocios)", fr: "Utilisateurs finaux (entreprises)" },
    roles: [],
    limit: 0,
    sectors: "BUSINESS",
    ask: "ordinary businesses",
  },
};

export const GOV_SECTORS = [
  { id: "HEALTH", label: { en: "Health", es: "Salud", fr: "Santé" } },
  { id: "NATIONAL_SECURITY", label: { en: "National security and police", es: "Seguridad nacional y policía", fr: "Sécurité nationale et police" } },
  { id: "WORKS", label: { en: "Works and infrastructure", es: "Obras públicas e infraestructura", fr: "Travaux publics et infrastructures" } },
  { id: "FINANCE", label: { en: "Finance and customs", es: "Finanzas y aduanas", fr: "Finances et douanes" } },
  { id: "EDUCATION", label: { en: "Education", es: "Educación", fr: "Éducation" } },
  { id: "AGRICULTURE", label: { en: "Agriculture and fisheries", es: "Agricultura y pesca", fr: "Agriculture et pêche" } },
  { id: "ENERGY", label: { en: "Energy and natural resources", es: "Energía y recursos naturales", fr: "Énergie et ressources naturelles" } },
  { id: "TRANSPORT", label: { en: "Transport, ports and airports", es: "Transporte, puertos y aeropuertos", fr: "Transports, ports et aéroports" } },
  { id: "UTILITIES", label: { en: "Water, electricity and utilities", es: "Agua, electricidad y servicios", fr: "Eau, électricité et services publics" } },
  { id: "HOUSING", label: { en: "Housing and planning", es: "Vivienda y planificación", fr: "Logement et urbanisme" } },
  { id: "JUSTICE", label: { en: "Justice, courts and prisons", es: "Justicia, tribunales y prisiones", fr: "Justice, tribunaux et prisons" } },
  { id: "TOURISM", label: { en: "Tourism and culture", es: "Turismo y cultura", fr: "Tourisme et culture" } },
  { id: "LOCAL_GOVERNMENT", label: { en: "Local government", es: "Gobierno local", fr: "Collectivités locales" } },
  { id: "DIGITAL", label: { en: "Public administration and digital", es: "Administración pública y digital", fr: "Administration publique et numérique" } },
  { id: "SPORT", label: { en: "Sport and youth", es: "Deporte y juventud", fr: "Sport et jeunesse" } },
  { id: "TRADE", label: { en: "Trade and industry", es: "Comercio e industria", fr: "Commerce et industrie" } },
] as const;

export const PRIVATE_SECTORS = [
  { id: "HOTELS", label: { en: "Hotels and resorts", es: "Hoteles y resorts", fr: "Hôtels et complexes" } },
  { id: "UNIVERSITIES", label: { en: "Universities and private schools", es: "Universidades y colegios privados", fr: "Universités et écoles privées" } },
  { id: "SUPERMARKETS", label: { en: "Supermarket chains", es: "Cadenas de supermercados", fr: "Chaînes de supermarchés" } },
  { id: "MALLS", label: { en: "Shopping malls", es: "Centros comerciales", fr: "Centres commerciaux" } },
  { id: "HOSPITALS", label: { en: "Private hospitals", es: "Hospitales privados", fr: "Hôpitaux privés" } },
  { id: "BANKS", label: { en: "Banks and insurance", es: "Bancos y seguros", fr: "Banques et assurances" } },
  { id: "STADIUMS", label: { en: "Stadiums and venues", es: "Estadios y recintos", fr: "Stades et salles" } },
  { id: "INDUSTRIAL", label: { en: "Factories, energy and warehouses", es: "Fábricas, energía y almacenes", fr: "Usines, énergie et entrepôts" } },
  { id: "DEVELOPERS", label: { en: "Property developers and towers", es: "Promotores y torres", fr: "Promoteurs et tours" } },
  { id: "CASINOS", label: { en: "Casinos and entertainment", es: "Casinos y entretenimiento", fr: "Casinos et loisirs" } },
  { id: "CONGLOMERATES", label: { en: "Large business groups", es: "Grandes grupos empresariales", fr: "Grands groupes" } },
  { id: "LOGISTICS", label: { en: "Private ports and logistics", es: "Puertos privados y logística", fr: "Ports privés et logistique" } },
] as const;

export type Sector = (typeof GOV_SECTORS)[number]["id"] | (typeof PRIVATE_SECTORS)[number]["id"] | BusinessType;
export const SECTORS = [...GOV_SECTORS, ...PRIVATE_SECTORS, ...BUSINESS_TYPES].map((s) => s.id) as [Sector, ...Sector[]];

export const sectorsFor = (segment: Segment): readonly { id: Sector; label: Text3 }[] => {
  const kind = SEGMENT_INFO[segment].sectors;
  return kind === "GOV" ? GOV_SECTORS : kind === "PRIVATE" ? PRIVATE_SECTORS : kind === "BUSINESS" ? BUSINESS_TYPES : [];
};

const pick = (t: Text3, lang: string) => t[(["en", "es", "fr"].includes(lang) ? lang : "en") as keyof Text3];
export const segmentLabel = (id: string, lang: string): string => {
  const s = SEGMENT_INFO[id as Segment];
  return s ? pick(s.label, lang) : id;
};
export const sectorLabel = (id: string | null | undefined, lang: string): string => {
  const s = [...GOV_SECTORS, ...PRIVATE_SECTORS, ...BUSINESS_TYPES].find((x) => x.id === id);
  return s ? pick(s.label, lang) : "";
};

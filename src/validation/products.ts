/**
 * Product lines offered in the keyword drop-downs (Find and Tenders).
 * The mobile app has an identical copy at mobile/src/validation/products.ts - keep the two in step.
 * `find` = what is typed into Google to find companies; `tender` = words looked for in tender notices.
 * To add a line: copy one, give it a new id, and fill in every language.
 */
import { countryByCode, type SearchLang } from "./countries";

type Product = { id: string; label: { en: string; es: string; fr: string }; find: Record<SearchLang, string>; tender: Record<SearchLang, readonly string[]> };

export const PRODUCTS = [
  {
    id: "CCTV",
    label: { en: "CCTV and cameras", es: "CCTV y cámaras", fr: "Vidéosurveillance et caméras" },
    find: { en: "CCTV installer", es: "instalación de cámaras de seguridad", fr: "installateur vidéosurveillance", nl: "camerabeveiliging installateur" },
    tender: { en: ["CCTV", "surveillance camera"], es: ["CCTV", "videovigilancia"], fr: ["vidéosurveillance", "caméras"], nl: ["camerabewaking", "camerasysteem"] },
  },
  {
    id: "ACCESS",
    label: { en: "Access control", es: "Control de acceso", fr: "Contrôle d'accès" },
    find: { en: "access control system installer", es: "control de acceso instalación", fr: "installateur contrôle d'accès", nl: "toegangscontrole installateur" },
    tender: { en: ["access control", "biometric"], es: ["control de acceso", "biométrico"], fr: ["contrôle d'accès", "biométrique"], nl: ["toegangscontrole"] },
  },
  {
    id: "ATTENDANCE",
    label: { en: "Time and attendance", es: "Control de asistencia", fr: "Gestion des temps" },
    find: { en: "time attendance system supplier", es: "reloj control de asistencia", fr: "pointeuse gestion des temps", nl: "tijdregistratie systeem" },
    tender: { en: ["time and attendance", "attendance system"], es: ["control de asistencia"], fr: ["gestion des temps", "pointeuse"], nl: ["tijdregistratie"] },
  },
  {
    id: "INTERCOM",
    label: { en: "Video intercom", es: "Videoportero", fr: "Interphone vidéo" },
    find: { en: "intercom installer", es: "videoportero instalación", fr: "installateur interphone", nl: "intercom installateur" },
    tender: { en: ["intercom"], es: ["intercomunicador", "videoportero"], fr: ["interphone"], nl: ["intercom"] },
  },
  {
    id: "ALARM",
    label: { en: "Intruder alarms", es: "Alarmas", fr: "Alarmes anti-intrusion" },
    find: { en: "burglar alarm installer", es: "alarmas de seguridad instalación", fr: "installateur alarme", nl: "alarmsysteem installateur" },
    tender: { en: ["intrusion alarm", "burglar alarm"], es: ["alarma", "intrusión"], fr: ["alarme", "intrusion"], nl: ["alarmsysteem"] },
  },
  {
    id: "FIRE",
    label: { en: "Fire alarm and safety", es: "Alarma contra incendios", fr: "Sécurité incendie" },
    find: { en: "fire alarm installer", es: "sistema contra incendios instalación", fr: "installateur sécurité incendie", nl: "brandmeldinstallatie" },
    tender: { en: ["fire alarm", "fire detection"], es: ["contra incendios", "detección de incendios"], fr: ["sécurité incendie", "détection incendie"], nl: ["brandmelding", "branddetectie"] },
  },
  {
    id: "GATES",
    label: { en: "Gates and barriers", es: "Portones y barreras", fr: "Portails et barrières" },
    find: { en: "automatic gate installer", es: "portones automáticos instalación", fr: "installateur portail automatique", nl: "automatische poort installateur" },
    tender: { en: ["automatic gate", "vehicle barrier", "turnstile"], es: ["portón automático", "barrera vehicular", "torniquete"], fr: ["portail automatique", "barrière", "tourniquet"], nl: ["slagboom", "tourniquet"] },
  },
  {
    id: "PARKING",
    label: { en: "Parking and number plates", es: "Estacionamiento y matrículas", fr: "Parking et plaques" },
    find: { en: "parking management system", es: "sistema de estacionamiento", fr: "système de gestion de parking", nl: "parkeersysteem" },
    tender: { en: ["parking management", "licence plate recognition", "license plate recognition"], es: ["estacionamiento", "reconocimiento de matrículas"], fr: ["gestion de parking", "lecture de plaques"], nl: ["parkeersysteem", "kentekenherkenning"] },
  },
  {
    id: "TRAFFIC",
    label: { en: "Traffic and smart city", es: "Tránsito y ciudad inteligente", fr: "Trafic et ville intelligente" },
    find: { en: "traffic systems contractor", es: "sistemas de tránsito empresa", fr: "systèmes de gestion du trafic", nl: "verkeerssystemen" },
    tender: { en: ["traffic management", "smart city", "speed camera"], es: ["gestión de tránsito", "ciudad inteligente"], fr: ["gestion du trafic", "ville intelligente"], nl: ["verkeersmanagement", "smart city"] },
  },
  {
    id: "NETWORK",
    label: { en: "Networking and switches", es: "Redes y switches", fr: "Réseaux et commutateurs" },
    find: { en: "network installation company", es: "instalación de redes", fr: "installation réseau informatique", nl: "netwerk installatie bedrijf" },
    tender: { en: ["network switch", "network infrastructure", "LAN"], es: ["infraestructura de red", "switches"], fr: ["infrastructure réseau", "commutateur"], nl: ["netwerkinfrastructuur"] },
  },
  {
    id: "CABLING",
    label: { en: "Structured cabling and fibre", es: "Cableado estructurado y fibra", fr: "Câblage structuré et fibre" },
    find: { en: "structured cabling contractor", es: "cableado estructurado", fr: "câblage informatique entreprise", nl: "netwerkbekabeling" },
    tender: { en: ["structured cabling", "fibre optic", "fiber optic"], es: ["cableado estructurado", "fibra óptica"], fr: ["câblage structuré", "fibre optique"], nl: ["bekabeling", "glasvezel"] },
  },
  {
    id: "WIFI",
    label: { en: "Wi-Fi and wireless links", es: "Wi-Fi y enlaces inalámbricos", fr: "Wi-Fi et liaisons sans fil" },
    find: { en: "WiFi installation service", es: "instalación WiFi empresa", fr: "installation WiFi entreprise", nl: "wifi installatie" },
    tender: { en: ["Wi-Fi", "WiFi", "wireless network"], es: ["WiFi", "red inalámbrica"], fr: ["WiFi", "réseau sans fil"], nl: ["wifi", "draadloos netwerk"] },
  },
  {
    id: "DISPLAY",
    label: { en: "Screens and video walls", es: "Pantallas y videowalls", fr: "Écrans et murs d'images" },
    find: { en: "LED display supplier", es: "pantallas LED proveedor", fr: "fournisseur écran LED", nl: "LED scherm leverancier" },
    tender: { en: ["video wall", "LED display", "digital signage"], es: ["videowall", "pantalla LED"], fr: ["mur d'images", "écran LED"], nl: ["videowall", "LED scherm"] },
  },
  {
    id: "WHITEBOARD",
    label: { en: "Interactive whiteboards", es: "Pizarras interactivas", fr: "Tableaux interactifs" },
    find: { en: "interactive whiteboard supplier", es: "pizarras interactivas proveedor", fr: "fournisseur tableau interactif", nl: "digibord leverancier" },
    tender: { en: ["interactive whiteboard", "interactive display", "smart board"], es: ["pizarra interactiva", "pantalla interactiva"], fr: ["tableau interactif", "écran interactif"], nl: ["digibord", "interactief scherm"] },
  },
  {
    id: "AV",
    label: { en: "Audio visual and conferencing", es: "Audiovisual y conferencias", fr: "Audiovisuel et conférence" },
    find: { en: "audio visual company", es: "empresa audiovisual instalación", fr: "entreprise audiovisuel installation", nl: "audiovisueel bedrijf" },
    tender: { en: ["audio visual", "video conferencing"], es: ["audiovisual", "videoconferencia"], fr: ["audiovisuel", "visioconférence"], nl: ["audiovisueel", "videoconferentie"] },
  },
  {
    id: "SMARTHOME",
    label: { en: "Smart home", es: "Casa inteligente", fr: "Maison connectée" },
    find: { en: "smart home installer", es: "domótica instalación", fr: "installateur domotique", nl: "domotica installateur" },
    tender: { en: ["smart home", "home automation"], es: ["domótica", "casa inteligente"], fr: ["domotique"], nl: ["domotica"] },
  },
  {
    id: "BMS",
    label: { en: "Building automation", es: "Automatización de edificios", fr: "Gestion technique du bâtiment" },
    find: { en: "building automation company", es: "automatización de edificios", fr: "gestion technique du bâtiment", nl: "gebouwautomatisering" },
    tender: { en: ["building management system", "building automation"], es: ["automatización de edificios"], fr: ["gestion technique du bâtiment"], nl: ["gebouwbeheersysteem"] },
  },
  {
    id: "THERMAL",
    label: { en: "Thermal and perimeter", es: "Térmica y perímetro", fr: "Thermique et périmètre" },
    find: { en: "perimeter security company", es: "seguridad perimetral empresa", fr: "sécurité périmétrique entreprise", nl: "terreinbeveiliging" },
    tender: { en: ["thermal camera", "perimeter security"], es: ["cámara térmica", "seguridad perimetral"], fr: ["caméra thermique", "sécurité périmétrique"], nl: ["warmtebeeldcamera", "terreinbeveiliging"] },
  },
  {
    id: "STORAGE",
    label: { en: "Servers and storage", es: "Servidores y almacenamiento", fr: "Serveurs et stockage" },
    find: { en: "IT solutions company", es: "empresa de soluciones informáticas", fr: "entreprise solutions informatiques", nl: "ICT bedrijf" },
    tender: { en: ["data centre", "data center", "server", "storage system"], es: ["centro de datos", "servidores"], fr: ["centre de données", "serveurs"], nl: ["datacenter", "servers"] },
  },
  {
    id: "POWER",
    label: { en: "Backup power and UPS", es: "Respaldo de energía y UPS", fr: "Alimentation de secours" },
    find: { en: "UPS backup power supplier", es: "UPS respaldo de energía proveedor", fr: "onduleur fournisseur", nl: "noodstroom UPS leverancier" },
    tender: { en: ["UPS", "uninterruptible power"], es: ["UPS", "energía ininterrumpida"], fr: ["onduleur"], nl: ["noodstroom", "UPS"] },
  },
  {
    id: "INTEGRATOR",
    label: { en: "System integrators", es: "Integradores de sistemas", fr: "Intégrateurs de systèmes" },
    find: { en: "security systems integrator", es: "integrador de sistemas de seguridad", fr: "intégrateur systèmes de sécurité", nl: "beveiligingssystemen bedrijf" },
    tender: { en: ["integrated security", "security system", "electronic security"], es: ["sistema de seguridad", "seguridad electrónica"], fr: ["système de sécurité", "sécurité électronique"], nl: ["beveiligingssysteem"] },
  },
  {
    id: "ELECTRICAL",
    label: { en: "Electrical contractors", es: "Contratistas eléctricos", fr: "Entreprises d'électricité" },
    find: { en: "electrical contractor", es: "contratista eléctrico", fr: "entreprise électricité", nl: "elektricien bedrijf" },
    tender: { en: ["electrical installation", "electrical works", "low voltage"], es: ["instalación eléctrica", "baja tensión"], fr: ["travaux électriques", "courants faibles"], nl: ["elektrische installatie", "zwakstroom"] },
  },
] as const satisfies readonly Product[];

export type ProductId = (typeof PRODUCTS)[number]["id"];
export const PRODUCT_IDS = PRODUCTS.map((p) => p.id) as [ProductId, ...ProductId[]];

const byId = (id: string): Product | undefined => PRODUCTS.find((p) => p.id === id);

export const productLabel = (id: string, lang: string): string => {
  const p = byId(id);
  return p ? p.label[(["en", "es", "fr"].includes(lang) ? lang : "en") as "en" | "es" | "fr"] : id;
};

/** The Google search term for a product line, in the main language companies use in that country */
export const findTerm = (id: string, country: string): string => byId(id)?.find[countryByCode(country)?.searchLangs[0] ?? "en"] ?? "";

/** Every word that counts as a match for these product lines, in that country's languages plus English */
export function tenderWords(ids: readonly string[], country: string): string[] {
  const langs = new Set<SearchLang>([...(countryByCode(country)?.searchLangs ?? []), "en"]);
  return [...new Set(ids.flatMap((id) => [...langs].flatMap((l) => byId(id)?.tender[l] ?? [])))];
}

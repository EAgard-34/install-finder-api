import type { BusinessType } from "../../validation/businesses";

/** First idea of what a company is, from its name and Google's own category. `sure` = no need to doubt it. */
export const KINDS = ["INSTALLER", "RESELLER", "COMPUTER_STORE", "END_USER", "CONSTRUCTION_SMALL", "SECURITY_CONSULTANT", "OTHER"] as const;
export type Kind = (typeof KINDS)[number];
export type Guess = { kind: Kind; sector: BusinessType | null; sure: boolean };

const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SECURITY = /cctv|surveillance|security (system|solution|camera|tech|electronic|product|equipment|suppl)|\balarms?\b|access control|electronic security|camaras? de seguridad|seguridad electronica|videovigilancia|videosurveillance|controle d'acces|beveiligingssyst|camerabewaking|smart home|home automation|system integrat|low voltage|structured cabling|gate (motor|automation|opener)|intercom/;
const GUARDS = /guard|patrol|bodyguard|vigilancia privada|vigilantes|gardiennage|bewaking/;
const SELLS = /\bstore\b|\bshop\b|suppl|trading|wholesale|import|tienda|\bventas?\b|magasin|winkel|groothandel/;
const COMPUTERS = /computer|laptop|\bpcs?\b|informatic|informatique|ordinateur|computadora|cell ?phone|mobile phone|\bit (service|solution|support|store)/;
/** Google's place types that are plainly somebody else's business */
const PLACES: Record<string, BusinessType> = {
  supermarket: "B_SUPERMARKET", grocery_store: "B_SUPERMARKET", restaurant: "B_RESTAURANT", bar: "B_BAR", casino: "B_BAR", hotel: "B_HOTEL", lodging: "B_HOTEL", pharmacy: "B_PHARMACY",
  hospital: "B_CLINIC", doctor: "B_CLINIC", dentist: "B_CLINIC", gas_station: "B_GAS", hardware_store: "B_HARDWARE", car_dealer: "B_CARS", car_rental: "B_CARS", car_repair: "B_GARAGE", auto_parts_store: "B_GARAGE",
  shopping_mall: "B_MALL", clothing_store: "B_RETAIL", furniture_store: "B_RETAIL", jewelry_store: "B_JEWELRY", bank: "B_FINANCE", school: "B_SCHOOL", church: "B_WORSHIP", mosque: "B_WORSHIP", hindu_temple: "B_WORSHIP", gym: "B_GYM", beauty_salon: "B_GYM",
};

export function guessKind(name: string, googleType: string | null, types: string[]): Guess {
  const text = plain(`${name} ${googleType ?? ""}`);
  const is = (kind: Kind, sure = false, sector: BusinessType | null = null): Guess => ({ kind, sure, sector });
  if (SECURITY.test(text)) return SELLS.test(text) ? is("RESELLER") : is("INSTALLER", true);
  if (GUARDS.test(text)) return is("OTHER", true);
  if (COMPUTERS.test(text) || types.includes("cell_phone_store")) return is("COMPUTER_STORE", COMPUTERS.test(plain(name)));
  if (types.includes("electronics_store") || /electronics/.test(text)) return is("RESELLER");
  const place = types.find((x) => PLACES[x]);
  if (place) return is("END_USER", false, PLACES[place]);
  if (/construct|building contractor/.test(text) && !/electric/.test(text)) return is("CONSTRUCTION_SMALL");
  return is("INSTALLER"); // it came up in a search for security companies
}

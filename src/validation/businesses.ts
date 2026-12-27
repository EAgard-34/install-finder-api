import { countryByCode, type SearchLang } from "./countries";

/**
 * Kinds of end user (ordinary businesses that buy cameras, alarms and access control).
 * The mobile app has an identical copy at mobile/src/validation/businesses.ts - keep the two in step.
 * `find` is what Google is asked for, in the country's own language.
 */
type Text3 = { en: string; es: string; fr: string };
export const BUSINESS_TYPES = [
  { id: "B_SUPERMARKET", label: { en: "Supermarkets and groceries", es: "Supermercados y colmados", fr: "Supermarchés et épiceries" }, find: { en: "supermarket", es: "supermercado", fr: "supermarché", nl: "supermarkt" } },
  { id: "B_RESTAURANT", label: { en: "Restaurants", es: "Restaurantes", fr: "Restaurants" }, find: { en: "restaurant", es: "restaurante", fr: "restaurant", nl: "restaurant" } },
  { id: "B_BAR", label: { en: "Bars, clubs and casinos", es: "Bares, discotecas y casinos", fr: "Bars, clubs et casinos" }, find: { en: "bar or casino", es: "bar discoteca casino", fr: "bar discothèque casino", nl: "bar casino" } },
  { id: "B_HOTEL", label: { en: "Hotels and guest houses", es: "Hoteles y casas de huéspedes", fr: "Hôtels et maisons d'hôtes" }, find: { en: "hotel guest house", es: "hotel", fr: "hôtel", nl: "hotel guesthouse" } },
  { id: "B_PHARMACY", label: { en: "Pharmacies", es: "Farmacias", fr: "Pharmacies" }, find: { en: "pharmacy", es: "farmacia", fr: "pharmacie", nl: "apotheek" } },
  { id: "B_CLINIC", label: { en: "Clinics and dentists", es: "Clínicas y dentistas", fr: "Cliniques et dentistes" }, find: { en: "medical clinic", es: "clínica médica", fr: "clinique médicale", nl: "medische kliniek" } },
  { id: "B_GAS", label: { en: "Gas stations", es: "Gasolineras", fr: "Stations-service" }, find: { en: "gas station", es: "gasolinera", fr: "station-service", nl: "tankstation" } },
  { id: "B_HARDWARE", label: { en: "Hardware and building supplies", es: "Ferreterías y materiales", fr: "Quincailleries et matériaux" }, find: { en: "hardware store", es: "ferretería", fr: "quincaillerie", nl: "bouwmarkt" } },
  { id: "B_WAREHOUSE", label: { en: "Warehouses and distributors", es: "Almacenes y distribuidoras", fr: "Entrepôts et grossistes" }, find: { en: "warehouse wholesaler", es: "almacén distribuidora", fr: "entrepôt grossiste", nl: "magazijn groothandel" } },
  { id: "B_FACTORY", label: { en: "Factories and manufacturers", es: "Fábricas", fr: "Usines et fabricants" }, find: { en: "manufacturer factory", es: "fábrica", fr: "usine fabricant", nl: "fabriek" } },
  { id: "B_CARS", label: { en: "Car dealers and rentals", es: "Concesionarios y alquiler de autos", fr: "Concessionnaires et location" }, find: { en: "car dealer", es: "concesionario de autos", fr: "concessionnaire automobile", nl: "autodealer" } },
  { id: "B_GARAGE", label: { en: "Garages and auto parts", es: "Talleres y repuestos", fr: "Garages et pièces auto" }, find: { en: "auto parts and repair", es: "taller y repuestos", fr: "garage pièces auto", nl: "garage auto-onderdelen" } },
  { id: "B_MALL", label: { en: "Malls and plazas", es: "Plazas comerciales", fr: "Centres commerciaux" }, find: { en: "shopping plaza", es: "plaza comercial", fr: "centre commercial", nl: "winkelcentrum" } },
  { id: "B_RETAIL", label: { en: "Shops: clothing, furniture, appliances", es: "Tiendas: ropa, muebles, electrodomésticos", fr: "Magasins : vêtements, meubles, électroménager" }, find: { en: "clothing furniture appliance store", es: "tienda de ropa y muebles", fr: "magasin vêtements meubles", nl: "kleding meubel winkel" } },
  { id: "B_JEWELRY", label: { en: "Jewellers and pawn shops", es: "Joyerías y casas de empeño", fr: "Bijouteries" }, find: { en: "jewelry store", es: "joyería", fr: "bijouterie", nl: "juwelier" } },
  { id: "B_FINANCE", label: { en: "Credit unions, banks and cambios", es: "Cooperativas, bancos y cambios", fr: "Banques et coopératives" }, find: { en: "credit union bank", es: "cooperativa banco", fr: "banque coopérative", nl: "bank kredietcoöperatie" } },
  { id: "B_OFFICE", label: { en: "Offices: law, accounting, insurance", es: "Oficinas: abogados, contables, seguros", fr: "Bureaux : avocats, comptables, assurances" }, find: { en: "law accounting insurance office", es: "oficina de abogados contadores seguros", fr: "cabinet avocat comptable assurance", nl: "advocaat accountant kantoor" } },
  { id: "B_SCHOOL", label: { en: "Private schools and daycares", es: "Colegios privados y guarderías", fr: "Écoles privées et crèches" }, find: { en: "private school preschool", es: "colegio privado", fr: "école privée crèche", nl: "privéschool kinderopvang" } },
  { id: "B_WORSHIP", label: { en: "Places of worship", es: "Lugares de culto", fr: "Lieux de culte" }, find: { en: "church temple mosque", es: "iglesia", fr: "église", nl: "kerk tempel moskee" } },
  { id: "B_GYM", label: { en: "Gyms and salons", es: "Gimnasios y salones", fr: "Salles de sport et salons" }, find: { en: "gym", es: "gimnasio", fr: "salle de sport", nl: "sportschool" } },
  { id: "B_APARTMENTS", label: { en: "Apartments and gated communities", es: "Apartamentos y residenciales", fr: "Résidences et copropriétés" }, find: { en: "apartment complex property management", es: "residencial administración de condominios", fr: "résidence syndic", nl: "appartementencomplex vastgoedbeheer" } },
  { id: "B_LOGISTICS", label: { en: "Couriers, trucking and shipping", es: "Mensajería, transporte y carga", fr: "Transport et logistique" }, find: { en: "courier trucking shipping company", es: "empresa de transporte y carga", fr: "entreprise de transport logistique", nl: "transportbedrijf koerier" } },
  { id: "B_FARM", label: { en: "Farms and agro shops", es: "Fincas y agropecuarias", fr: "Fermes et agrofournitures" }, find: { en: "farm agro shop", es: "finca agropecuaria", fr: "ferme agricole", nl: "boerderij landbouw" } },
] as const satisfies readonly { id: string; label: Text3; find: Record<SearchLang, string> }[];

export type BusinessType = (typeof BUSINESS_TYPES)[number]["id"];
export const BUSINESS_IDS = BUSINESS_TYPES.map((b) => b.id) as [BusinessType, ...BusinessType[]];
export const businessLabel = (id: string | null | undefined, lang: string): string => {
  const b = BUSINESS_TYPES.find((x) => x.id === id);
  return b ? b.label[(["en", "es", "fr"].includes(lang) ? lang : "en") as keyof Text3] : "";
};
export const businessTerm = (id: BusinessType, country: string) => BUSINESS_TYPES.find((b) => b.id === id)!.find[countryByCode(country)?.searchLangs[0] ?? "en"];

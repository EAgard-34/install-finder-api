/**
 * Each country split into regions, with the main towns of each.
 * The mobile app has an identical copy at mobile/src/validation/regions.ts - keep the two in step.
 */
export type Region = { name: string; towns: string[] };

export const REGIONS: Record<string, Region[]> = {
  TT: [
    { name: "Port of Spain and West", towns: ["Port of Spain", "Woodbrook", "Maraval", "Diego Martin", "Carenage", "Chaguaramas"] },
    { name: "East-West Corridor", towns: ["Laventille", "San Juan", "Barataria", "St. Joseph", "Curepe", "St. Augustine", "Tunapuna", "Arouca", "Trincity", "Piarco", "Arima"] },
    { name: "North-East", towns: ["Sangre Grande", "Valencia", "Toco"] },
    { name: "Central", towns: ["Chaguanas", "Cunupia", "Freeport", "Couva", "Point Lisas", "Claxton Bay", "Tabaquite"] },
    { name: "San Fernando and South", towns: ["San Fernando", "Marabella", "Gasparillo", "Princes Town", "Debe", "Penal"] },
    { name: "South-West", towns: ["Siparia", "Fyzabad", "La Brea", "Point Fortin", "Cedros"] },
    { name: "South-East", towns: ["Rio Claro", "Mayaro", "Guayaguayare"] },
    { name: "Tobago", towns: ["Scarborough", "Crown Point", "Roxborough", "Plymouth"] },
  ],
  JM: [
    { name: "Kingston and St. Andrew", towns: ["Kingston", "New Kingston", "Half Way Tree", "Liguanea", "Constant Spring"] },
    { name: "St. Catherine", towns: ["Spanish Town", "Portmore", "Old Harbour", "Linstead"] },
    { name: "Clarendon and Manchester", towns: ["May Pen", "Mandeville", "Christiana"] },
    { name: "St. Elizabeth and Westmoreland", towns: ["Santa Cruz", "Black River", "Savanna-la-Mar", "Negril"] },
    { name: "St. James and Hanover", towns: ["Montego Bay", "Lucea"] },
    { name: "Trelawny and St. Ann", towns: ["Falmouth", "Ocho Rios", "St. Ann's Bay", "Brown's Town", "Runaway Bay"] },
    { name: "St. Mary and Portland", towns: ["Port Maria", "Annotto Bay", "Port Antonio"] },
    { name: "St. Thomas", towns: ["Morant Bay", "Yallahs"] },
  ],
  GY: [
    { name: "Georgetown", towns: ["Georgetown"] },
    { name: "East Bank Demerara", towns: ["Providence", "Diamond", "Timehri"] },
    { name: "East Coast Demerara", towns: ["Ogle", "Beterverwagting", "Buxton", "Mahaica"] },
    { name: "West Demerara", towns: ["Vreed en Hoop", "Leonora", "Parika"] },
    { name: "Linden", towns: ["Linden"] },
    { name: "Berbice", towns: ["New Amsterdam", "Rose Hall", "Port Mourant", "Corriverton"] },
    { name: "Essequibo and Interior", towns: ["Anna Regina", "Bartica", "Lethem", "Mahdia"] },
  ],
  BB: [
    { name: "Bridgetown and St. Michael", towns: ["Bridgetown", "Warrens", "Wildey"] },
    { name: "South Coast", towns: ["Hastings", "Worthing", "St. Lawrence Gap", "Oistins"] },
    { name: "West Coast", towns: ["Holetown", "Speightstown"] },
    { name: "East and Centre", towns: ["Six Cross Roads", "Bathsheba", "Belleplaine"] },
  ],
  SR: [
    { name: "Paramaribo", towns: ["Paramaribo"] },
    { name: "Wanica and Para", towns: ["Lelydorp", "Onverwacht", "Zanderij"] },
    { name: "Commewijne and Marowijne", towns: ["Nieuw Amsterdam", "Tamanredjo", "Moengo", "Albina"] },
    { name: "Saramacca, Coronie and Nickerie", towns: ["Groningen", "Totness", "Nieuw Nickerie", "Wageningen"] },
    { name: "Brokopondo", towns: ["Brokopondo"] },
  ],
  DO: [
    { name: "Santo Domingo", towns: ["Santo Domingo", "Santo Domingo Este", "Santo Domingo Norte", "Boca Chica"] },
    { name: "Santiago and Cibao", towns: ["Santiago de los Caballeros", "La Vega", "Moca", "San Francisco de Macorís", "Bonao"] },
    { name: "North Coast", towns: ["Puerto Plata", "Sosúa", "Cabarete", "Samaná", "Las Terrenas"] },
    { name: "East", towns: ["Punta Cana", "Bávaro", "Higüey", "La Romana", "San Pedro de Macorís"] },
    { name: "South", towns: ["San Cristóbal", "Baní", "Azua", "Barahona"] },
  ],
  HT: [
    { name: "Port-au-Prince area", towns: ["Port-au-Prince", "Pétion-Ville", "Delmas", "Carrefour"] },
    { name: "North", towns: ["Cap-Haïtien", "Fort-Liberté", "Port-de-Paix"] },
    { name: "Artibonite and Centre", towns: ["Gonaïves", "Saint-Marc", "Hinche", "Mirebalais"] },
    { name: "South", towns: ["Les Cayes", "Jacmel", "Jérémie", "Miragoâne"] },
  ],
  BS: [
    { name: "New Providence", towns: ["Nassau", "Cable Beach", "Paradise Island"] },
    { name: "Grand Bahama", towns: ["Freeport", "Lucaya"] },
    { name: "Abaco", towns: ["Marsh Harbour", "Treasure Cay"] },
    { name: "Other islands", towns: ["Governor's Harbour", "George Town", "Andros Town"] },
  ],
  AG: [{ name: "St. John's and North", towns: ["St. John's", "Coolidge"] }, { name: "Centre and South", towns: ["All Saints", "English Harbour", "Jolly Harbour"] }, { name: "Barbuda", towns: ["Codrington"] }],
  AI: [{ name: "Centre", towns: ["The Valley", "Sandy Ground", "Blowing Point"] }, { name: "West", towns: ["West End"] }],
  AW: [{ name: "Oranjestad", towns: ["Oranjestad"] }, { name: "North", towns: ["Noord", "Palm Beach", "Paradera"] }, { name: "South", towns: ["San Nicolaas", "Santa Cruz", "Savaneta"] }],
  BQ: [{ name: "Bonaire", towns: ["Kralendijk", "Rincon"] }],
  VG: [{ name: "Tortola", towns: ["Road Town", "East End", "West End"] }, { name: "Virgin Gorda", towns: ["Spanish Town"] }],
  KY: [{ name: "George Town and West Bay", towns: ["George Town", "Seven Mile Beach", "West Bay"] }, { name: "East", towns: ["Bodden Town", "East End"] }, { name: "Cayman Brac", towns: ["Cayman Brac"] }],
  CW: [{ name: "Willemstad", towns: ["Willemstad", "Punda", "Otrobanda"] }, { name: "East and South", towns: ["Santa Rosa", "Jan Thiel"] }, { name: "West", towns: ["Sint Michiel", "Barber", "Westpunt"] }],
  DM: [{ name: "Roseau and South", towns: ["Roseau", "Canefield"] }, { name: "North", towns: ["Portsmouth", "Marigot"] }],
  GD: [{ name: "St. George's and South", towns: ["St. George's", "Grand Anse"] }, { name: "North and East", towns: ["Grenville", "Gouyave", "Sauteurs"] }, { name: "Carriacou", towns: ["Hillsborough"] }],
  GP: [{ name: "Pointe-à-Pitre area", towns: ["Pointe-à-Pitre", "Les Abymes", "Baie-Mahault", "Le Gosier"] }, { name: "Grande-Terre", towns: ["Sainte-Anne", "Saint-François", "Le Moule"] }, { name: "Basse-Terre", towns: ["Basse-Terre", "Capesterre-Belle-Eau", "Sainte-Rose"] }],
  MQ: [{ name: "Centre", towns: ["Fort-de-France", "Le Lamentin", "Schoelcher"] }, { name: "South", towns: ["Ducos", "Le François", "Le Marin", "Rivière-Salée"] }, { name: "North", towns: ["Le Robert", "La Trinité", "Sainte-Marie"] }],
  MS: [{ name: "Montserrat", towns: ["Brades", "Little Bay", "Salem"] }],
  BL: [{ name: "Saint Barthélemy", towns: ["Gustavia", "Saint-Jean"] }],
  KN: [{ name: "St. Kitts", towns: ["Basseterre", "Frigate Bay", "Sandy Point Town"] }, { name: "Nevis", towns: ["Charlestown"] }],
  LC: [{ name: "Castries and North", towns: ["Castries", "Gros Islet", "Rodney Bay"] }, { name: "East", towns: ["Dennery", "Micoud"] }, { name: "South", towns: ["Vieux Fort", "Soufrière"] }],
  MF: [{ name: "Saint Martin", towns: ["Marigot", "Grand Case", "Sandy Ground"] }],
  VC: [{ name: "Kingstown and South", towns: ["Kingstown", "Arnos Vale", "Calliaqua"] }, { name: "Windward and Leeward", towns: ["Georgetown", "Layou", "Barrouallie"] }, { name: "Grenadines", towns: ["Port Elizabeth", "Canouan", "Union Island"] }],
  SX: [{ name: "Sint Maarten", towns: ["Philipsburg", "Simpson Bay", "Cole Bay", "Cul de Sac"] }],
  TC: [{ name: "Providenciales", towns: ["Providenciales", "Grace Bay"] }, { name: "Other islands", towns: ["Grand Turk", "North Caicos", "South Caicos"] }],
};

export const regionsOf = (country: string): Region[] => REGIONS[country] ?? [];
export const regionByName = (country: string, name: string | null | undefined) => regionsOf(country).find((r) => r.name === name);
export const townsOf = (country: string) => regionsOf(country).flatMap((r) => r.towns);
/** The region a town belongs to */
export const regionOfTown = (country: string, town: string | null | undefined) =>
  town ? regionsOf(country).find((r) => r.name === town || r.towns.some((t) => t.toLowerCase() === town.toLowerCase())) : undefined;

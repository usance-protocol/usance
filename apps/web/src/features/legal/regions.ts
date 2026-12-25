export interface BlockedPlace {
  code: string;
  name: string;
  programme: string;
}

export const BLOCKED_COUNTRIES: readonly BlockedPlace[] = [
  { code: "BY", name: "Belarus", programme: "EU and UK sanctions; OFAC Belarus programme" },
  { code: "CU", name: "Cuba", programme: "OFAC comprehensive embargo" },
  { code: "IR", name: "Iran", programme: "OFAC comprehensive sanctions; UN, EU and UK measures" },
  {
    code: "KP",
    name: "North Korea",
    programme: "OFAC comprehensive sanctions; UN Security Council",
  },
  { code: "RU", name: "Russia", programme: "EU and UK sanctions; OFAC Russia programme" },
  { code: "SY", name: "Syria", programme: "OFAC, EU and UK sanctions" },
];

export const BLOCKED_UA_REGIONS: readonly BlockedPlace[] = [
  { code: "09", name: "Luhansk", programme: "OFAC territory-wide embargo; EU and UK measures" },
  { code: "14", name: "Donetsk", programme: "OFAC territory-wide embargo; EU and UK measures" },
  { code: "23", name: "Zaporizhzhia", programme: "EU and UK measures on occupied territory" },
  { code: "40", name: "Sevastopol", programme: "OFAC Crimea embargo; EU and UK measures" },
  { code: "43", name: "Crimea", programme: "OFAC Crimea embargo; EU and UK measures" },
  { code: "65", name: "Kherson", programme: "EU and UK measures on occupied territory" },
];

const COUNTRIES = new Set(BLOCKED_COUNTRIES.map((entry) => entry.code));
const UA_REGIONS = new Set(BLOCKED_UA_REGIONS.map((entry) => entry.code));

export function isBlocked(country: string | null, region: string | null): boolean {
  const place = country?.toUpperCase() ?? "";
  if (COUNTRIES.has(place)) {
    return true;
  }
  return place === "UA" && region !== null && UA_REGIONS.has(region.toUpperCase());
}

import { domainLibraries, type SpecificDomainId } from "@/modules/public/data/journey/diagnostic-domains";
import { moroccoRegions } from "@/modules/shared/lib/geo/morocco-regions";

/**
 * Optional company details collected in step 4 of the client profile. They are stored under `company_details`
 * and `library_codes` in the versioned profile, and bounded by `private.validate_client_profile_details_v1`
 * (migration 20261219120000): same keys, same closed lists, same ranges.
 */
export const revenueBands = ["UNDER_500K", "FROM_500K_TO_2M", "FROM_2M_TO_10M", "FROM_10M_TO_50M", "OVER_50M", "NOT_DISCLOSED"] as const;
export type RevenueBand = (typeof revenueBands)[number];
export const certificationCodes = ["ISO_9001", "ISO_14001", "ISO_27001", "ISO_45001", "HACCP", "OTHER"] as const;
export type CertificationCode = (typeof certificationCodes)[number];
export const domainIds = Object.keys(domainLibraries) as SpecificDomainId[];

export type CompanyDetails = {
  capital_amount_minor?: number;
  revenue_band?: RevenueBand;
  site_count?: number;
  intervention_regions?: string[];
  certifications?: CertificationCode[];
  insurance_civil_liability?: boolean;
};

/** "12 500,50" → 1250050 centimes. Exact decimal parsing: a money amount never goes through a float. */
export function madToMinor(input: string): number | null {
  const text = input.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  const match = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || "0");
}

export function minorToMad(minor: number | null | undefined): string {
  if (minor == null || !Number.isInteger(minor) || minor < 0) return "";
  const whole = Math.floor(minor / 100);
  const cents = minor % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, "0")}`;
}

const regionCodes = new Set<string>(moroccoRegions.map((region) => region.code));
const revenueSet = new Set<string>(revenueBands);
const certificationSet = new Set<string>(certificationCodes);
const domainSet = new Set<string>(domainIds);

type Source = { get(name: string): FormDataEntryValue | null; getAll(name: string): FormDataEntryValue[] };

function texts(source: Source, name: string): string[] {
  return source.getAll(name).filter((value): value is string => typeof value === "string");
}

/** Reads the step-4 fields. `invalid` lists the form fields whose value is present but not acceptable. */
export function readCompanyDetails(source: Source): { details: CompanyDetails; libraryCodes: string[]; invalid: string[] } {
  const details: CompanyDetails = {};
  const invalid: string[] = [];

  const capital = String(source.get("capitalAmount") ?? "").trim();
  if (capital) {
    const minor = madToMinor(capital);
    if (minor === null || minor > 1_000_000_000_000_000) invalid.push("capitalAmount"); else details.capital_amount_minor = minor;
  }
  const revenue = String(source.get("revenueBand") ?? "").trim();
  if (revenue) { if (revenueSet.has(revenue)) details.revenue_band = revenue as RevenueBand; else invalid.push("revenueBand"); }
  const sites = String(source.get("siteCount") ?? "").trim();
  if (sites) {
    const count = Number(sites);
    if (/^\d{1,6}$/.test(sites) && count >= 1 && count <= 100_000) details.site_count = count; else invalid.push("siteCount");
  }
  const regions = [...new Set(texts(source, "interventionRegions"))];
  if (regions.length) { if (regions.every((code) => regionCodes.has(code))) details.intervention_regions = regions; else invalid.push("interventionRegions"); }
  const certifications = [...new Set(texts(source, "certifications"))];
  if (certifications.length) { if (certifications.every((code) => certificationSet.has(code))) details.certifications = certifications as CertificationCode[]; else invalid.push("certifications"); }
  const insurance = String(source.get("insuranceCivilLiability") ?? "").trim();
  if (insurance) { if (insurance === "yes" || insurance === "no") details.insurance_civil_liability = insurance === "yes"; else invalid.push("insuranceCivilLiability"); }

  const domains = [...new Set(texts(source, "domains"))];
  let libraryCodes: string[] = [];
  if (domains.length) {
    if (domains.every((id) => domainSet.has(id))) libraryCodes = [...new Set(domains.flatMap((id) => domainLibraries[id as SpecificDomainId]))];
    else invalid.push("domains");
  }
  return { details, libraryCodes, invalid };
}

/** Domains already covered by the saved `library_codes` (a domain is selected when all its libraries are present). */
export function domainsFromLibraryCodes(codes: readonly string[] | undefined): SpecificDomainId[] {
  const have = new Set(codes ?? []);
  return domainIds.filter((id) => domainLibraries[id].every((code) => have.has(code)));
}

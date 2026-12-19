import { describe, expect, it } from "vitest";
import { domainsFromLibraryCodes, madToMinor, minorToMad, readCompanyDetails } from "./profile-details";

function form(entries: [string, string][]) {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

describe("madToMinor / minorToMad", () => {
  it("converts exactly, with comma or point and thin spaces", () => {
    expect(madToMinor("12 500,50")).toBe(1250050);
    expect(madToMinor("100")).toBe(10000);
    expect(madToMinor("0.5")).toBe(50);
    expect(madToMinor("19.99")).toBe(1999);
  });
  it("refuses anything that is not a plain amount", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1e5", "12,5,5"]) expect(madToMinor(bad)).toBeNull();
  });
  it("round-trips", () => {
    expect(minorToMad(1250050)).toBe("12500.50");
    expect(minorToMad(10000)).toBe("100");
    expect(minorToMad(null)).toBe("");
  });
});

describe("readCompanyDetails", () => {
  it("returns nothing when the optional step is left empty", () => {
    expect(readCompanyDetails(form([]))).toEqual({ details: {}, libraryCodes: [], invalid: [] });
  });

  it("builds the bounded payload and maps domains to libraries", () => {
    const result = readCompanyDetails(form([
      ["capitalAmount", "50 000"], ["revenueBand", "FROM_2M_TO_10M"], ["siteCount", "3"],
      ["interventionRegions", "ORIENTAL"], ["interventionRegions", "FES_MEKNES"], ["interventionRegions", "ORIENTAL"],
      ["certifications", "ISO_9001"], ["insuranceCivilLiability", "no"], ["domains", "finance"], ["domains", "customers"],
    ]));
    expect(result.invalid).toEqual([]);
    expect(result.details).toEqual({
      capital_amount_minor: 5_000_000, revenue_band: "FROM_2M_TO_10M", site_count: 3,
      intervention_regions: ["ORIENTAL", "FES_MEKNES"], certifications: ["ISO_9001"], insurance_civil_liability: false,
    });
    expect(result.libraryCodes.sort()).toEqual(["ACC", "COM", "SALES"]);
  });

  it("flags every unacceptable value by its form field", () => {
    const result = readCompanyDetails(form([
      ["capitalAmount", "beaucoup"], ["revenueBand", "HUGE"], ["siteCount", "0"], ["interventionRegions", "MARS"],
      ["certifications", "ISO_0"], ["insuranceCivilLiability", "maybe"], ["domains", "cooking"],
    ]));
    expect(result.invalid.sort()).toEqual(["capitalAmount", "certifications", "domains", "insuranceCivilLiability", "interventionRegions", "revenueBand", "siteCount"]);
    expect(result.details).toEqual({});
  });
});

describe("domainsFromLibraryCodes", () => {
  it("selects a domain only when all its libraries are saved", () => {
    expect(domainsFromLibraryCodes(["ACC", "SALES"])).toEqual(["finance"]);
    expect(domainsFromLibraryCodes(["SALES", "COM", "ACC"]).sort()).toEqual(["customers", "finance"]);
    expect(domainsFromLibraryCodes(undefined)).toEqual([]);
  });
});

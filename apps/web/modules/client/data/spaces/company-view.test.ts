import { describe, expect, it } from "vitest";
import { toCompanyFile } from "./company-view";

type RecordInput = Parameters<typeof toCompanyFile>[0];

describe("company file", () => {
  it("keeps null what was never filled in", () => {
    expect(toCompanyFile({ legalName: "Atlas SARL", ice: null, latestProfile: null })).toEqual({ legalName: "Atlas SARL", ice: null, activity: null, address: null, phone: null, email: null });
  });
  it("writes the registered address on one line, with or without postal code", () => {
    const data = { activity: "Conseil", registered_city: "Agadir", registered_address: { line1: "Rue 1", postal_code: "80000", country_code: "MA" }, contact: { phone: "0500", email: "a@b.invalid" } };
    const record = { legalName: "Atlas", ice: "ICE1", latestProfile: { version: 1, createdAt: "", data } } as unknown as RecordInput;
    expect(toCompanyFile(record)).toMatchObject({ address: "Rue 1, 80000 Agadir", activity: "Conseil", phone: "0500", email: "a@b.invalid" });
    data.registered_address.postal_code = "";
    expect(toCompanyFile(record).address).toBe("Rue 1, Agadir");
  });
});

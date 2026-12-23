import { describe, expect, it } from "vitest";
import { requiredDocumentStatuses } from "./required-documents";

const today = "2026-12-19";
const required = ["REGISTRATION_DOCUMENT", "REPRESENTATIVE_AUTHORITY"] as const;

describe("requiredDocumentStatuses", () => {
  it("marks a never-uploaded document missing", () => {
    expect(requiredDocumentStatuses(required, [], today).map((item) => item.state)).toEqual(["MISSING", "MISSING"]);
  });

  it("does not count an expired document and shows its expiry", () => {
    const result = requiredDocumentStatuses(required, [
      { type: "REPRESENTATIVE_AUTHORITY", status: "PENDING_REVIEW", expiresOn: "2026-12-07", version: 1 },
      { type: "TAX_DOCUMENT", status: "PENDING_REVIEW", expiresOn: "2026-12-16", version: 1 },
    ], today);
    expect(result).toEqual([
      { type: "REGISTRATION_DOCUMENT", state: "MISSING", expiresOn: null },
      { type: "REPRESENTATIVE_AUTHORITY", state: "EXPIRED", expiresOn: "2026-12-07" },
    ]);
  });

  it("counts a document expiring today, with or without an expiry date", () => {
    const result = requiredDocumentStatuses(required, [
      { type: "REGISTRATION_DOCUMENT", status: "PENDING_REVIEW", expiresOn: null, version: 1 },
      { type: "REPRESENTATIVE_AUTHORITY", status: "PENDING_REVIEW", expiresOn: today, version: 1 },
    ], today);
    expect(result.map((item) => item.state)).toEqual(["IN_REVIEW", "IN_REVIEW"]);
  });

  it("prefers a valid newer document over an expired or rejected older one", () => {
    const result = requiredDocumentStatuses(["REGISTRATION_DOCUMENT"], [
      { type: "REGISTRATION_DOCUMENT", status: "REJECTED", expiresOn: null, version: 1 },
      { type: "REGISTRATION_DOCUMENT", status: "VERIFIED", expiresOn: "2027-01-01", version: 2 },
    ], today);
    expect(result).toEqual([{ type: "REGISTRATION_DOCUMENT", state: "VERIFIED", expiresOn: "2027-01-01" }]);
  });

  it("reports a rejected document that has no valid replacement, and ignores pending uploads and duplicates", () => {
    const result = requiredDocumentStatuses(["REGISTRATION_DOCUMENT", "REGISTRATION_DOCUMENT"], [
      { type: "REGISTRATION_DOCUMENT", status: "REJECTED", expiresOn: null, version: 1 },
      { type: "REGISTRATION_DOCUMENT", status: "UPLOAD_PENDING", expiresOn: null, version: 2 },
    ], today);
    expect(result).toEqual([{ type: "REGISTRATION_DOCUMENT", state: "REJECTED", expiresOn: null }]);
  });
});

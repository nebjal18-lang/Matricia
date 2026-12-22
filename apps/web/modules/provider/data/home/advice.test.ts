import { describe, expect, it } from "vitest";
import { buildHomeAdvice, buildProviderAdvice, countDocumentExpiry, type ProviderAdviceInput } from "./advice";

const calm: ProviderAdviceInput = { regionCount: 2, documentsExpired: 0, documentsExpiringSoon: 0, capacityStatus: "AVAILABLE", consultationsDue: 0, matriciaOverdue: false };

describe("countDocumentExpiry", () => {
  it("counts expired and soon-expiring documents only", () => {
    expect(countDocumentExpiry([
      { status: "VERIFIED", expiresOn: "2026-12-01" },
      { status: "VERIFIED", expiresOn: "2026-12-20" },
      { status: "VERIFIED", expiresOn: "2027-06-01" },
      { status: "VERIFIED", expiresOn: null },
      { status: "REJECTED", expiresOn: "2026-11-01" },
    ], "2026-12-06")).toEqual({ expired: 1, expiringSoon: 1 });
  });
});

describe("buildProviderAdvice", () => {
  it("stays silent when nothing needs attention", () => {
    expect(buildProviderAdvice(calm, "fr", "")).toEqual([]);
  });

  it("never advises from unreadable facts", () => {
    expect(buildProviderAdvice({ regionCount: null, documentsExpired: null, documentsExpiringSoon: null, capacityStatus: null, consultationsDue: null, matriciaOverdue: null }, "fr", "")).toEqual([]);
  });

  it("puts what blocks incoming work first and keeps three at most", () => {
    const advice = buildProviderAdvice({ regionCount: 0, documentsExpired: 1, documentsExpiringSoon: 2, capacityStatus: "FULL", consultationsDue: 3, matriciaOverdue: true }, "fr", "?organizationId=o");
    expect(advice.map((item) => item.kind)).toEqual(["NO_REGION", "DOCUMENT_EXPIRED", "NOT_RECEIVING"]);
    expect(advice[0]).toMatchObject({ title: "Aucune région d’intervention déclarée", actionLabel: "Déclarer mes régions", href: "/fr/sous-traitant/qualification?organizationId=o#zones" });
  });

  it("explains waiting requests and expiring documents in Arabic", () => {
    const advice = buildProviderAdvice({ ...calm, documentsExpiringSoon: 1, consultationsDue: 2 }, "ar", "?organizationId=o");
    expect(advice.map((item) => item.kind)).toEqual(["DOCUMENT_EXPIRING", "CONSULTATIONS_WAITING"]);
    expect(advice[1]!.title).toBe("2 طلب في انتظار ردكم");
    expect(advice[1]!.href).toBe("/ar/sous-traitant/consultations?organizationId=o&tab=answer");
  });

  it("does not repeat on the home page what the status bar already asks for", () => {
    const facts = { ...calm, regionCount: 0, documentsExpired: 1, consultationsDue: 2, matriciaOverdue: true };
    const kinds = (bar: { folderIncomplete: boolean; actionHref: string | null }) => buildHomeAdvice(facts, bar, "fr", "").map((item) => item.kind);
    expect(kinds({ folderIncomplete: true, actionHref: "/fr/sous-traitant/identite" })).toEqual(["DOCUMENT_EXPIRED", "MATRICIA_OVERDUE", "CONSULTATIONS_WAITING"]);
    expect(kinds({ folderIncomplete: false, actionHref: "/fr/sous-traitant/consultations?organizationId=o" })).toEqual(["NO_REGION", "DOCUMENT_EXPIRED", "MATRICIA_OVERDUE"]);
    expect(kinds({ folderIncomplete: false, actionHref: "/fr/sous-traitant/facturation/factures-matricia" })).toEqual(["NO_REGION", "DOCUMENT_EXPIRED", "CONSULTATIONS_WAITING"]);
  });

  it("only proposes links, never an action executed for the provider", () => {
    const advice = buildProviderAdvice({ regionCount: 0, documentsExpired: 1, documentsExpiringSoon: 1, capacityStatus: "PAUSED", consultationsDue: 1, matriciaOverdue: true }, "fr", "");
    for (const item of advice) expect(item.href).toMatch(/^(\/fr\/sous-traitant\/|#)/);
  });
});

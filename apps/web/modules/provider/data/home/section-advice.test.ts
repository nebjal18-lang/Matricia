import { describe, expect, it } from "vitest";
import { buildSectionAdvice, type ProviderSectionFacts } from "./section-advice";

const none: ProviderSectionFacts = {
  deliverablesDue: 0, activeMissions: 1, consultationsDue: 0, invoicesOutstanding: 0,
  matriciaOverdue: false, documentsExpired: 0, documentsExpiringSoon: 0, qualificationNextStep: null,
};
const q = "?organizationId=x";

describe("buildSectionAdvice", () => {
  it("returns nothing when every fact is fine or unreadable", () => {
    for (const section of ["missions", "documents", "billing", "qualification"] as const) {
      expect(buildSectionAdvice(section, none, "fr", q)).toEqual([]);
      const unknown = Object.fromEntries(Object.keys(none).map((key) => [key, null])) as ProviderSectionFacts;
      expect(buildSectionAdvice(section, unknown, "fr", q)).toEqual([]);
    }
  });

  it("guides missions toward deliverables and, without missions, toward requests", () => {
    const advice = buildSectionAdvice("missions", { ...none, deliverablesDue: 2, activeMissions: 0, consultationsDue: 3 }, "fr", q);
    expect(advice.map((item) => item.kind)).toEqual(["DELIVERABLES_DUE", "NO_MISSION_YET"]);
    expect(advice[0]?.title).toBe("2 livrables à remettre");
    expect(advice[1]?.href).toBe("/fr/sous-traitant/consultations?organizationId=x");
  });

  it("warns about expired and expiring documents, then the missing documents step", () => {
    const advice = buildSectionAdvice("documents", { ...none, documentsExpired: 1, documentsExpiringSoon: 2, qualificationNextStep: "documents" }, "fr", q);
    expect(advice.map((item) => item.kind)).toEqual(["DOCUMENT_EXPIRED", "DOCUMENT_EXPIRING", "QUALIFICATION_NEXT_STEP"]);
    expect(advice[0]?.title).toBe("1 document expiré");
    expect(buildSectionAdvice("documents", { ...none, qualificationNextStep: "services" }, "fr", q)).toEqual([]);
  });

  it("names the next qualification step with its page", () => {
    const [advice] = buildSectionAdvice("qualification", { ...none, qualificationNextStep: "services" }, "ar", q);
    expect(advice?.title).toBe("اختاروا الخدمات التي تنجزونها");
    expect(advice?.href).toBe("/ar/sous-traitant/services?organizationId=x");
  });

  it("puts a Matricia overdue before missions to collect, in French and Arabic", () => {
    const facts = { ...none, matriciaOverdue: true, invoicesOutstanding: 2, clientBillableNow: 2 };
    expect(buildSectionAdvice("billing", facts, "fr", q).map((item) => item.title)).toEqual([
      "Vous avez un retard de paiement envers Matricia", "2 missions réceptionnées à encaisser",
    ]);
    expect(buildSectionAdvice("billing", { ...none, clientBillableNow: 1 }, "fr", q)[0]?.title).toBe("1 mission réceptionnée à encaisser");
    // Unpaid Matricia invoices are never shown as client invoices.
    expect(buildSectionAdvice("billing", { ...none, invoicesOutstanding: 3 }, "fr", q)).toEqual([]);
    expect(buildSectionAdvice("billing", facts, "ar", q)[0]?.href).toBe("/ar/sous-traitant/facturation/pre-releve?organizationId=x");
  });

  it("never returns more than three advices", () => {
    const facts = { ...none, documentsExpired: 1, documentsExpiringSoon: 1, qualificationNextStep: "documents" as const };
    expect(buildSectionAdvice("qualification", facts, "fr", q).length).toBeLessThanOrEqual(3);
  });
});

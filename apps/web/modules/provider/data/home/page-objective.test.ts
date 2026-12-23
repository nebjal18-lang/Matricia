import { describe, expect, it } from "vitest";
import { computeProviderQualificationProgress } from "../qualification/progress";
import { providerMessagesStatus, providerObjectiveStatus, providerRestriction, providerSectionObjective, type ProviderObjectiveFacts } from "./page-objective";

const qualified = computeProviderQualificationProgress({
  profileExists: true, overallStatus: "ACTIVE", serviceCount: 1, documentCount: 1, capacityDeclared: true,
  questionnaire: null, partnerContractStatus: "SIGNED", activeMissions: 0,
});
const newcomer = computeProviderQualificationProgress({
  profileExists: true, overallStatus: "PROFILE_INCOMPLETE", serviceCount: 0, documentCount: 0, capacityDeclared: false,
  questionnaire: null, partnerContractStatus: "NOT_SIGNED", activeMissions: 0,
});
const facts: ProviderObjectiveFacts = {
  profileStatus: "ACTIVE", qualification: qualified, consultationsDue: 0, quotesInProgress: 0, activeMissions: 0,
  deliverablesDue: 0, invoicesOutstanding: 0, matriciaBalance: { due: [], nextDueOn: null, overdue: false, planEligible: false },
  documentsExpired: 0, documentsExpiringSoon: 0,
};
const q = "?organizationId=x";

describe("provider page objective", () => {
  it("states one objective per menu entry in French and Arabic", () => {
    for (const section of ["home", "opportunities", "missions", "billing", "messages", "company"] as const) {
      expect(providerSectionObjective(section, "fr").length).toBeGreaterThan(20);
      expect(providerSectionObjective(section, "ar").length).toBeGreaterThan(10);
    }
  });

  it("counts the remaining steps, contract included, for a newcomer", () => {
    const status = providerObjectiveStatus("home", { ...facts, profileStatus: "PROFILE_INCOMPLETE", qualification: newcomer }, "fr", q);
    expect(status?.status).toBe("Dossier complété à 17 % — 5 étapes restantes");
    expect(status?.action?.href).toBe("/fr/sous-traitant/services?organizationId=x");
  });

  it("announces the review delay once the folder is complete and waiting for Matricia", () => {
    const waiting = computeProviderQualificationProgress({
      profileExists: true, overallStatus: "UNDER_REVIEW", serviceCount: 1, documentCount: 1, capacityDeclared: true,
      questionnaire: null, partnerContractStatus: "SIGNED", activeMissions: 0,
    });
    const fr = providerObjectiveStatus("home", { ...facts, profileStatus: "UNDER_REVIEW", qualification: waiting }, "fr", q);
    expect(fr?.status).toBe("Dossier complet, en cours d’examen par Matricia.");
    const announced = { ...facts, profileStatus: "UNDER_REVIEW", qualification: waiting, reviewSlaBusinessDays: 2 };
    expect(providerObjectiveStatus("home", announced, "fr", q)?.status).toBe("Dossier complet, en cours d’examen par Matricia. Délai annoncé : 2 jours ouvrés.");
    const ar = providerObjectiveStatus("home", announced, "ar", q);
    expect(ar?.status).toContain("يومَا عمل");
    expect(ar?.status).toContain("قيد المراجعة");
    expect(providerObjectiveStatus("home", { ...announced, reviewSlaBusinessDays: 3 }, "ar", q)?.status).toContain("3 أيام عمل");
  });
  it("sends an unqualified provider from requests to the folder", () => {
    const status = providerObjectiveStatus("opportunities", { ...facts, qualification: newcomer }, "fr", q);
    expect(status?.status).toContain("dossier accepté");
  });

  it("prioritises an overdue Matricia invoice on the home page and in Argent", () => {
    const overdue = { ...facts, matriciaBalance: { due: [{ currency: "MAD", amountMinor: "125050" }], nextDueOn: "2026-12-01", overdue: true, planEligible: true } };
    expect(providerObjectiveStatus("home", overdue, "fr", q)?.tone).toBe("urgent");
    const billing = providerObjectiveStatus("billing", overdue, "fr", q);
    expect(billing?.status).toContain("Dû à Matricia");
    expect(billing?.action?.href).toBe("/fr/sous-traitant/facturation/factures-matricia?organizationId=x");
  });

  it("explains a mission-free page instead of showing empty lists", () => {
    expect(providerObjectiveStatus("missions", facts, "fr", q)?.status).toContain("Aucune mission en cours");
    expect(providerObjectiveStatus("missions", { ...facts, activeMissions: 2, deliverablesDue: 1 }, "ar", q)?.tone).toBe("urgent");
  });

  it("states the inbox for the messages page", () => {
    expect(providerMessagesStatus(0, "fr", q)?.action?.href).toBe("/fr/sous-traitant/consultations?organizationId=x");
    expect(providerMessagesStatus(3, "fr", q)?.status).toBe("3 conversations");
    expect(providerMessagesStatus(null, "ar", q)).toBeNull();
  });

  it("returns nothing when the facts are unreadable", () => {
    expect(providerObjectiveStatus("missions", { ...facts, activeMissions: null }, "fr", q)).toBeNull();
    expect(providerObjectiveStatus("home", { ...facts, qualification: null }, "fr", q)).toBeNull();
  });

  it("explains a financial restriction with its consequence and the way out", () => {
    const restriction = providerRestriction({ ...facts, profileStatus: "FINANCIAL_RESTRICTED" }, "fr", q);
    expect(restriction?.title).toBe("Compte restreint : facture Matricia impayée");
    expect(restriction?.why).toContain("missions en cours");
    expect(providerRestriction({ ...facts, profileStatus: "SUSPENDED" }, "fr", q)?.action.href).toBe("/fr/contact");
    expect(providerRestriction({ ...facts, profileStatus: "TERMINATED" }, "ar", q)?.action.href).toBe("/ar/contact");
    expect(providerRestriction(facts, "fr", q)).toBeNull();
  });
});

describe("why no request arrives", () => {
  const ready = { ...facts, consultationsDue: 0 };
  it("names the matching blocker in priority order", () => {
    expect(providerObjectiveStatus("opportunities", { ...ready, regionCount: 0 }, "fr", q)?.status).toBe("Pas de nouvelle demande : aucune région d’intervention déclarée.");
    expect(providerObjectiveStatus("opportunities", { ...ready, regionCount: 2, capacityStatus: "FULL" }, "fr", q)?.status).toContain("Complet");
    const open = providerObjectiveStatus("opportunities", { ...ready, regionCount: 2, capacityStatus: "AVAILABLE" }, "fr", q);
    expect(open?.status).toContain("Aucune nouvelle demande");
    // The empty requests card carries the link: no second button in the status bar.
    expect(open?.action).toBeNull();
  });
});

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProvidersPanel } from "./providers-panel";
import { getAdminProviderMessages } from "./messages";
import type { AdminProvider, AdminProviderDashboard } from "@/modules/admin/data/providers/model";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }) }));

const loadedAt = "2026-12-13T12:00:00.000Z";
const hoursAgo = (hours: number) => new Date(Date.parse(loadedAt) - hours * 3_600_000).toISOString();
// Échéance fournie par la base : 48 h après le début de la revue (jours ouvrés, hors week-end).
const dueFrom = (startedAt: string) => new Date(Date.parse(startedAt) + 48 * 3_600_000).toISOString();
const provider = (id: string, name: string, patch: Partial<AdminProvider>): AdminProvider => {
  const reviewRequestedAt = patch.reviewRequestedAt ?? hoursAgo(2);
  return {
    organizationId: id, organizationName: name, companyStatus: "UNDER_REVIEW", overallStatus: "UNDER_REVIEW",
    partnerContractStatus: "PENDING", rowVersion: 1, reviewDueAt: dueFrom(reviewRequestedAt), ...patch, reviewRequestedAt,
  };
};
const base: AdminProviderDashboard = {
  capabilities: { qualificationDecision: true, financeAction: false, readOnly: false },
  providers: [], services: [], documents: [], statements: [], invoices: [], payments: [], accounts: [],
  creditNotes: [], paymentPlans: [], collectionCases: [], totalsByCurrency: [], limitsReached: [], loadedAt,
  reviewSla: { businessDays: 2, warningPercent: 75 },
};
const keys = (items: AdminProvider[]) => Object.fromEntries(items.map((item) => [`company:${item.organizationId}`, `key-${item.organizationId}`]));
const render = (dashboard: AdminProviderDashboard, locale: "fr" | "ar") =>
  renderToStaticMarkup(<ProvidersPanel dashboard={dashboard} locale={locale} messages={getAdminProviderMessages(locale)} keys={keys(dashboard.providers)} />);

const fresh = provider("00000000-0000-4000-8000-000000000001", "Atelier Atlas", { reviewRequestedAt: hoursAgo(5) });
const late = provider("00000000-0000-4000-8000-000000000002", "Studio Rabat", { reviewRequestedAt: hoursAgo(60) });
const soon = provider("00000000-0000-4000-8000-000000000003", "Maison Fès", { reviewRequestedAt: hoursAgo(40) });
const verified = provider("00000000-0000-4000-8000-000000000004", "Cabinet Souss", { companyStatus: "VERIFIED", overallStatus: "ACTIVE", partnerContractStatus: "PENDING", reviewRequestedAt: hoursAgo(300) });

describe("délai de revue des dossiers sous-traitants (plan 4.6)", () => {
  it("FR : indicateur par dossier, synthèse et dossiers en retard en tête", () => {
    const html = render({ ...base, providers: [fresh, late, soon] }, "fr");
    expect(html).toContain("3 dossier(s) en revue, dont 1 hors du délai annoncé (2 jours ouvrés).");
    expect(html).toContain("Délai dépassé");
    expect(html).toContain("En revue depuis 60 h, soit 12 h de retard sur le délai annoncé (2 jours ouvrés).");
    expect(html).toContain("Échéance proche");
    expect(html).toContain("Dans le délai");
    expect(html).toContain('data-review-delay="OVERDUE"');
    const order = ["Studio Rabat", "Maison Fès", "Atelier Atlas"].map((name) => html.indexOf(name));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("AR : mêmes informations en arabe", () => {
    const html = render({ ...base, providers: [fresh, late] }, "ar");
    expect(html).toContain("تجاوز الأجل");
    expect(html).toContain("ضمن الأجل");
    expect(html).toContain("2 ملف قيد المراجعة، منها 1 تجاوز الأجل المعلن (يومَا عمل).");
    expect(html).toContain('data-review-delay="OVERDUE"');
  });

  it("aucun indicateur pour un dossier déjà vérifié, ni de synthèse sans dossier en revue", () => {
    const html = render({ ...base, providers: [verified] }, "fr");
    expect(html).not.toContain("data-review-delay");
    expect(html).not.toContain("en revue, ");
  });

  it("sans heure de chargement ou sans date de début : pas d'indicateur inventé", () => {
    const withoutClock: AdminProviderDashboard = { ...base, loadedAt: undefined };
    expect(render({ ...withoutClock, providers: [late] }, "fr")).not.toContain("data-review-delay");
    expect(render({ ...base, providers: [{ ...late, reviewRequestedAt: null }] }, "fr")).not.toContain("data-review-delay");
  });

  it("l'indicateur reste visible sans droit de décision (lecture seule)", () => {
    const html = render({ ...base, capabilities: { qualificationDecision: false, financeAction: false, readOnly: true }, providers: [late] }, "fr");
    expect(html).toContain('data-review-delay="OVERDUE"');
    expect(html).toContain("Délai dépassé");
  });

  it("l'indicateur ne dépend pas de la couleur seule : l'état est écrit", () => {
    const html = render({ ...base, providers: [late] }, "fr");
    expect(html).toMatch(/Délai dépassé<\/span>/);
  });
});

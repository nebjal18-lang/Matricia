import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("./actions", () => ({ setProviderReviewSla: vi.fn() }));
import { ReviewSlaForm } from "./review-sla-form";
import { ProvidersPanel } from "./providers-panel";
import { getAdminProviderMessages } from "./messages";
import type { AdminProviderDashboard } from "@/modules/admin/data/providers/model";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }) }));

const sla = { businessDays: 2, warningPercent: 75, version: 3, holidays: ["2026-12-22", "2026-12-25"] };

describe("formulaire du délai de revue (plan 4.6)", () => {
  it("FR : champs nommés, valeurs en vigueur préremplies, jours fériés une date par ligne", () => {
    const html = renderToStaticMarkup(<ReviewSlaForm locale="fr" sla={sla} />);
    expect(html).toContain("Délai de revue annoncé");
    expect(html).toContain("Version en vigueur : 3.");
    for (const name of ["businessDays", "warningPercent", "holidays", "reason"]) expect(html).toContain(`name="${name}"`);
    expect(html).toContain('value="2"');
    expect(html).toContain('value="75"');
    expect(html).toContain("2026-12-22\n2026-12-25");
    expect(html).toContain("Enregistrer une nouvelle version");
    expect((html.match(/<label/g) ?? []).length).toBe(4);
  });

  it("AR : mêmes champs, textes en arabe, dates en saisie gauche-droite", () => {
    const html = renderToStaticMarkup(<ReviewSlaForm locale="ar" sla={sla} />);
    expect(html).toContain("أجل المراجعة المعلن");
    expect(html).toContain("النسخة السارية: 3.");
    expect(html).toContain("تسجيل نسخة جديدة");
    expect(html).toContain('dir="ltr"');
  });

  it("valeurs par défaut sûres quand la base ne répond pas", () => {
    const html = renderToStaticMarkup(<ReviewSlaForm locale="fr" sla={null} />);
    expect(html).toContain("Version en vigueur inconnue.");
    expect(html).toContain('value="2"');
    expect(html).toContain('value="75"');
  });

  const base: AdminProviderDashboard = {
    capabilities: { qualificationDecision: true, financeAction: false, readOnly: false },
    providers: [], services: [], documents: [], statements: [], invoices: [], payments: [], accounts: [],
    creditNotes: [], paymentPlans: [], collectionCases: [], totalsByCurrency: [], limitsReached: [], loadedAt: "2026-12-13T12:00:00.000Z", reviewSla: sla,
  };
  const render = (dashboard: AdminProviderDashboard) => renderToStaticMarkup(<ProvidersPanel dashboard={dashboard} locale="fr" messages={getAdminProviderMessages("fr")} keys={{}} />);

  it("le panneau n'affiche le formulaire qu'aux administrateurs autorisés", () => {
    expect(render({ ...base, capabilities: { ...base.capabilities, reviewSlaEdit: true } })).toContain("data-review-sla-form");
    expect(render(base)).not.toContain("data-review-sla-form");
    expect(render({ ...base, capabilities: { ...base.capabilities, reviewSlaEdit: false } })).not.toContain("data-review-sla-form");
  });
});

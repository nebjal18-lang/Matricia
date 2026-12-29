import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
import { ProviderHomeBoard } from "@/modules/provider/screens/spaces/boards";
import type { ProviderHomeSnapshot } from "@/modules/provider/data/home/repository";
import type { ProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";

const counts = { consultationsDue: 2, quotesInProgress: 1, activeMissions: 3, deliverablesDue: 1, invoicesOutstanding: 0 };
const progress = (folderState: ProviderQualificationProgress["folderState"], percent = 40): ProviderQualificationProgress => ({
  steps: [
    { id: "company", done: true }, { id: "services", done: true }, { id: "documents", done: false },
    { id: "questionnaire", done: false }, { id: "capacity", done: false },
  ],
  completed: 2, total: 5, percent, nextStep: "documents", folderState, partnerContract: "to_sign", services: "declared",
});
function snapshot(overrides: Partial<Extract<ProviderHomeSnapshot, { status: "success" }>>): ProviderHomeSnapshot {
  return {
    status: "success", stage: "new", counts, blockers: [], organizationName: "Studio Atlas", organizationId: "org",
    consultations: [], capacity: { status: "AVAILABLE", domains: "—", zones: "—" }, reputation: { published: 0, latest: null },
    qualification: null, matriciaBalance: null, profileComplete: true, treatItems: [], ...overrides,
  };
}
const render = (snap: ProviderHomeSnapshot, locale: "fr" | "ar" = "fr") =>
  renderToStaticMarkup(<ProviderHomeBoard locale={locale} query="?organizationId=org" actionItems={[]} snapshot={snap} />);

describe("ProviderHomeBoard by stage", () => {
  it("shows qualification progress, the next step and the badge once for an unqualified provider", () => {
    const html = render(snapshot({ stage: "new", qualification: progress("incomplete") }));
    expect(html).toContain('data-home-view="unqualified"');
    expect(html).not.toContain("provider-home-intro");
    expect(html).toContain("Ajouter mes pièces");
    expect(html).toContain("Le contrat partenaire vous sera proposé une fois");
    expect(html).not.toContain("Contrat partenaire à signer");
    expect(html).toContain("Ce que la qualification vous ouvre");
    expect(html).not.toContain("Mon travail");
  });

  it("shows the work home with clickable indicators and the Matricia balance once qualified", () => {
    const html = render(snapshot({
      stage: "qualified",
      qualification: { ...progress("qualified", 100), nextStep: null },
      matriciaBalance: { due: [{ currency: "MAD", amountMinor: "125050" }], nextDueOn: "2026-12-20", overdue: false, planEligible: true },
    }));
    expect(html).toContain('data-home-view="qualified"');
    expect(html).toContain("Bonjour, Studio Atlas");
    expect(html).not.toContain("provider-treat-now"); // nothing to do: the objective banner says so
    expect(html).toContain("Mon travail");
    expect(html).toContain("/fr/sous-traitant/missions?organizationId=org");
    expect(html).toContain("Missions en cours");
    expect(html).toContain("Demandes à répondre");
    expect(html).toContain("Mon argent");
    expect(html).toContain("À payer à Matricia");
    expect(html).toContain("Prochaine échéance");
    expect(html).toContain("Ma réputation");
    expect(html).not.toContain("pour recevoir vos premières demandes");
  });

  it("explains what is blocked, why and how to request a review when restricted", () => {
    const html = render(snapshot({
      stage: "blocked",
      qualification: progress("restricted"),
      blockers: [{ scope: "organization", serviceLabel: null, reasonCodes: ["SUSPENDED"], nextAction: "" }],
    }), "ar");
    expect(html).toContain('data-home-view="restricted"');
    expect(html).toContain("ما هو موقوف");
    expect(html).toContain("كيف تطلبون إعادة الفحص");
    expect(html).toContain("/ar/sous-traitant/messages?organizationId=org");
  });

  it("shows Matricia advice from real facts, with a link and no automatic action", () => {
    const html = render(snapshot({ stage: "qualified", advice: { regionCount: 0, documentsExpired: 0, documentsExpiringSoon: 0, capacityStatus: "AVAILABLE", consultationsDue: 0, matriciaOverdue: false } }));
    expect(html).toContain("Conseils de Matricia");
    expect(html).toContain("Aucune région d’intervention déclarée");
    expect(html).toContain("#zones");
    const quiet = render(snapshot({ stage: "qualified", advice: { regionCount: 3, documentsExpired: 0, documentsExpiringSoon: 0, capacityStatus: "AVAILABLE", consultationsDue: 0, matriciaOverdue: false } }));
    expect(quiet).not.toContain("Conseils de Matricia");
  });

  it("shows a dash instead of a made-up zero when a counter is unreadable", () => {
    const html = render(snapshot({ stage: "qualified", counts: { ...counts, activeMissions: null } }));
    expect(html).toMatch(/<strong>—<\/strong><span>Missions en cours<\/span>/);
  });
});

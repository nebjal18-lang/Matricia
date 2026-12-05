import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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
    expect(html.match(/Profil complet à 40 %/g)).toHaveLength(1);
    expect(html).toContain("Ajouter mes pièces");
    expect(html).toContain("Contrat partenaire à signer");
    expect(html).toContain("Ce que la qualification vous ouvre");
    expect(html).not.toContain("Mes indicateurs");
  });

  it("shows the work home with clickable indicators and the Matricia balance once qualified", () => {
    const html = render(snapshot({
      stage: "qualified",
      qualification: { ...progress("qualified", 100), nextStep: null },
      matriciaBalance: { due: [{ currency: "MAD", amountMinor: "125050" }], nextDueOn: "2026-12-20", overdue: false, planEligible: true },
    }));
    expect(html).toContain('data-home-view="qualified"');
    expect(html).toContain("Mes indicateurs");
    expect(html).toContain("/fr/sous-traitant/missions?organizationId=org");
    expect(html).toContain("Missions actives");
    expect(html).toContain("Ma semaine");
    expect(html).toContain("2 consultations à répondre");
    expect(html).toContain("Ce que je dois à Matricia");
    expect(html).toContain("Prochaine échéance");
    expect(html).not.toContain("Profil complet à");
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

  it("shows a dash instead of a made-up zero when a counter is unreadable", () => {
    const html = render(snapshot({ stage: "qualified", counts: { ...counts, activeMissions: null } }));
    expect(html).toMatch(/<strong>—<\/strong><span>Missions actives<\/span>/);
  });
});

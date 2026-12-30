import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
import { ProviderHomeBoard } from "@/modules/provider/screens/home/home-board";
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
    expect(html).toContain('href="/ar/contact"');
  });

  it("shows Matricia advice from real facts, with a link and no automatic action", () => {
    const html = render(snapshot({ stage: "qualified", advice: { regionCount: 0, documentsExpired: 0, documentsExpiringSoon: 0, capacityStatus: "AVAILABLE", consultationsDue: 0, matriciaOverdue: false } }));
    expect(html).toContain("Conseils de Matricia");
    expect(html).toContain("Aucune région d’intervention déclarée");
    expect(html).toContain("#zones");
    const quiet = render(snapshot({ stage: "qualified", advice: { regionCount: 3, documentsExpired: 0, documentsExpiringSoon: 0, capacityStatus: "AVAILABLE", consultationsDue: 0, matriciaOverdue: false } }));
    expect(quiet).not.toContain("Conseils de Matricia");
  });

  it("follows the home mockup: actions, six-step journey, requests, capacity, reputation and activity", () => {
    const item = (id: string, title: string) => ({ id, kind: "NOTIFICATION" as const, title, detail: "", organizationName: "Studio Atlas", organizationId: "org", priority: "HIGH" as const, mandatory: false, href: "/fr/sous-traitant/missions/m1", occurredAt: "2026-12-28T00:00:00Z", dueAt: "2027-01-02T09:00:00Z", requiresHumanReview: false });
    const html = render(snapshot({
      stage: "qualified",
      qualification: { ...progress("qualified", 100), nextStep: null },
      acceptedServices: 3,
      treatItems: [item("deliverable:1", "Panneaux du stand"), item("milestone:2", "Fichiers d’impression"), item("consultation:3", "Reportage photo"), item("consultation:4", "Livret d’accueil"), item("quote:5", "Catalogue")],
      consultations: [{ id: "c1", title: "Reportage photo", status: "Nouvelle", href: "/fr/sous-traitant/consultations/c1?organizationId=org", tone: "sky" }],
      reputation: { published: 2, latest: "Un délai plus court aurait renforcé votre offre.", overallBasisPoints: 8870, badge: "Fournisseur de confiance" },
      activity: { status: "ready", months: ["2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z"], requests: [2, 5], offers: [1, 4], missions: [1, 3] },
    }));
    expect(html.match(/<h1>/gu)).toHaveLength(1);
    expect(html).toContain("À traiter maintenant");
    expect(html).toContain("5 actions");
    // One card of each kind before a second request; the rest opens under the cards, so all five can be reached.
    const [tiles, others] = html.split("<summary>Voir l’autre action</summary>");
    expect(tiles).not.toContain("Livret d’accueil");
    expect(others).toContain("Livret d’accueil");
    expect(html).toContain("À corriger");
    expect(html.match(/data-state="done"/gu)).toHaveLength(6);
    expect(html).toContain("3 services acceptés");
    expect(html).toContain("Capacité et disponibilité");
    expect(html).toContain("<strong>89</strong><span>sur 100</span>");
    expect(html).toContain("Fournisseur de confiance");
    expect(html).toContain("Demandes reçues");
  });

  it("shows a dash instead of a made-up zero when a counter is unreadable", () => {
    const html = render(snapshot({ stage: "qualified", counts: { ...counts, activeMissions: null } }));
    expect(html).toMatch(/<strong>—<\/strong><span>Missions en cours<\/span>/);
  });
});

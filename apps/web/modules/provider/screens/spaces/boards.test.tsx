import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it,vi } from "vitest";
import { ProviderHomeBoard } from "@/modules/provider/screens/home/home-board";
import { ConsultationsBoard,ProviderMissionsBoard,QuotesBoard } from "./boards";
import { ProviderDocumentsBoard,renewalState } from "@/modules/provider/screens/documents/documents-board";
import { ReputationBoard } from "@/modules/provider/screens/reputation/reputation-board";
import { ServicesBoard } from "@/modules/provider/screens/services/services-board";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));

const emptyReputation = { organizationName: "Atlas", feedback: [], snapshots: [], badges: [] };
const today = "2026-12-30";

describe("provider space boards", () => {
  it.each(["fr", "ar"] as const)("describes actual private document access without promising public or discretionary sharing in %s", (locale) => {
    const html = renderToStaticMarkup(<ProviderDocumentsBoard locale={locale} query="" today={today} documents={[]} />);
    expect(html).toContain(locale === "ar" ? "وثائقكم خاصة" : "Vos documents sont privés");
    expect(html).toContain(locale === "ar" ? "فرق Matricia المخولة" : "équipes Matricia habilitées");
    expect(html).toContain(locale === "ar" ? "أصحاب الامتياز المفوضين" : "franchisés mandatés");
    expect(html).not.toMatch(/acteurs publics|الفاعلين العموميين|Vous gardez le contrôle/u);
  });

  it("compose le cycle prestataire sans exemple illustratif", () => {
    const html = [
      renderToStaticMarkup(<ProviderHomeBoard locale="fr" query="" />),
      renderToStaticMarkup(<ServicesBoard locale="fr" query="" />),
      renderToStaticMarkup(<ConsultationsBoard locale="fr" query="" />),
      renderToStaticMarkup(<QuotesBoard locale="fr" query="" />),
      renderToStaticMarkup(<ProviderMissionsBoard locale="fr" query="" />),
      renderToStaticMarkup(<ProviderDocumentsBoard locale="fr" query="" documents={[{ id: "11111111-1111-4111-8111-111111111111", kind: "LEGAL", code: "RC_ATLAS", version: 1, status: "VERIFIED", expiresOn: "2027-01-01" }]} today={today} />),
      renderToStaticMarkup(<ReputationBoard locale="fr" query="" dashboard={emptyReputation} />),
    ].join("\n");
    expect(html).not.toContain("provider-treat-now"); // nothing to do: the objective banner says so
    expect(html).not.toContain("Répondre à une consultation");
    // Home without snapshot must not flash "Complétez votre profil" beside an unknown journey state.
    expect(html).not.toContain("Complétez votre profil pour accéder");
    expect(html).toContain("Aucun service n’est encore déclaré.");
    expect(html).not.toContain("Appui et conseil");
    expect(html).toContain("Pas encore de devis. Répondez à une demande pour préparer votre premier devis.");
    expect(html).not.toContain("Accompagnement stratégique");
    expect(html).toContain("RC atlas");
    expect(html).toContain("À renouveler bientôt");
    expect(html).not.toContain("Extrait d’immatriculation");
    expect(html).toContain("Comment les retours apparaissent");
    expect(html).not.toContain("/sous-traitant/consultations/cr1");
    expect(html).toContain("/fr/sous-traitant/consultations");
    expect(html).not.toMatch(/exemple illustratif/i);
  });

  it("n’invente pas de listes quand le métier est chargé", () => {
    const liveHome = renderToStaticMarkup(<ProviderHomeBoard locale="fr" query="" actionItems={[]} />);
    expect(liveHome).not.toContain("provider-treat-now"); // nothing to do: the objective banner says so
    expect(liveHome).not.toContain("Les nouvelles demandes de clients apparaîtront ici.");
    expect(liveHome).not.toContain("Répondre à une consultation");
    expect(liveHome).not.toContain("/sous-traitant/consultations/cr1");

    const liveServices = renderToStaticMarkup(<ServicesBoard locale="fr" query="" services={[]} />);
    expect(liveServices).toContain("Aucun service n’est encore déclaré.");
    expect(liveServices).not.toContain("Appui stratégique");

    const liveRep = renderToStaticMarkup(<ReputationBoard locale="fr" query="" dashboard={emptyReputation} />);
    expect(liveRep).toContain("Aucun retour anonymisé");
    expect(liveRep).not.toContain("Mission clôturée — accompagnement");

    const liveMissions = renderToStaticMarkup(<ProviderMissionsBoard locale="fr" query="" rows={[]} />);
    expect(liveMissions).toContain("Pas encore de mission");
    expect(liveMissions).toContain("Voir les demandes");
    expect(liveMissions).not.toContain("Accompagnement stratégique");

    const liveHomeSnap = renderToStaticMarkup(
      <ProviderHomeBoard
        locale="fr"
        query=""
        actionItems={[]}
        snapshot={{
          status: "success",
          stage: "qualified",
          profileComplete: true,
          counts: { consultationsDue: 1, quotesInProgress: 0, activeMissions: 0, deliverablesDue: 0, invoicesOutstanding: 0 },
          blockers: [],
          organizationName: "Studio Atlas",
          organizationId: "11111111-1111-4111-8111-111111111111",
          treatItems: [],
          consultations: [{ id: "c1", title: "Lot CVC Rabat", status: "À répondre", href: "/fr/sous-traitant/consultations/11111111-1111-4111-8111-111111111111", tone: "peach" }],
          capacity: { status: "AVAILABLE", domains: "Digital et IT", zones: "—" },
          reputation: { published: 0, latest: null },
        }}
      />,
    );
    expect(liveHomeSnap).toContain("Lot CVC Rabat");
    expect(liveHomeSnap).toMatch(/value="AVAILABLE" aria-pressed="true"/);
    expect(liveHomeSnap).not.toContain("/sous-traitant/consultations/cr1");
    expect(liveHomeSnap).not.toMatch(/>AVAILABLE</);
  });

  it("ne parle de renouvellement qu’à l’approche de la date de fin", () => {
    expect(renewalState(null, today)).toBeNull();
    expect(renewalState("2027-12-30", today)).toBeNull();
    expect(renewalState("2027-02-28", today)).toBe("soon");
    expect(renewalState("2026-12-30", today)).toBe("soon");
    expect(renewalState("2026-12-29", today)).toBe("expired");
  });

  it("explique le classement d’un devis au lieu d’un rapport de chiffres", () => {
    const html = renderToStaticMarkup(<ReputationBoard locale="fr" query="" dashboard={{ ...emptyReputation, feedback: [{ rankingPosition: 2, rankedQuoteCount: 3, methodologyVersion: "V1", publishedAt: "2026-12-01T10:00:00Z", axes: [{ dimension: "DELIVERY", messageFr: "Délai plus long que l’offre retenue.", messageAr: "أجل أطول." }] }] }} />);
    expect(html).toContain("Votre devis : 2e sur 3");
    expect(html).toContain("Délai plus long que l’offre retenue.");
    expect(html).not.toContain("2/3");
  });

  it("n’affiche pas de tâches admin et oriente le devis vers le dossier prestataire", () => {
    const invitationId = "11111111-1111-4111-8111-111111111111";
    const quoteId = "22222222-2222-4222-8222-222222222222";
    const domainQuote = {
      id: `quote:${quoteId}`,
      kind: "NOTIFICATION" as const,
      title: "Demande IT avec devis à comparer",
      detail: "Devis à finaliser",
      organizationName: "Prestataire · Assurance",
      organizationId: "33333333-3333-4333-8333-333333333333",
      priority: "HIGH" as const,
      mandatory: false,
      href: `/fr/sous-traitant/devis/${quoteId}`,
      occurredAt: "2026-11-10T00:00:00Z",
      dueAt: "2026-11-12T00:00:00Z",
      requiresHumanReview: false,
    };
    const html = renderToStaticMarkup(
      <ProviderHomeBoard
        locale="fr"
        query="?organizationId=33333333-3333-4333-8333-333333333333"
        actionItems={[
          {
            ...domainQuote,
            id: "work:admin",
            kind: "WORK_ITEM",
            title: "Score diagnostic IT à instruire",
            href: "/fr/administration/command-center",
            organizationId: null,
            organizationName: null,
          },
          {
            ...domainQuote,
            id: "work:personal",
            kind: "WORK_ITEM",
            title: "Demande d’accès aux données personnelles",
            href: "/fr/administration/command-center",
            organizationId: null,
            organizationName: null,
          },
        ]}
        snapshot={{
          status: "success",
          stage: "qualified",
          profileComplete: true,
          counts: { consultationsDue: 0, quotesInProgress: 1, activeMissions: 0, deliverablesDue: 0, invoicesOutstanding: 0 },
          blockers: [],
          organizationName: "Prestataire · Assurance",
          organizationId: "33333333-3333-4333-8333-333333333333",
          treatItems: [domainQuote],
          consultations: [],
          capacity: { status: "NOT_DECLARED", domains: "—", zones: "—" },
          reputation: { published: 0, latest: null },
        }}
      />,
    );
    expect(html).toContain("Préparer mon devis");
    expect(html).toContain(`/fr/sous-traitant/devis/${quoteId}`);
    expect(html).not.toContain("/administration/command-center");
    expect(html).not.toContain("Score diagnostic IT");
    expect(html).not.toContain("données personnelles");
    expect(html).not.toContain("Complétez votre profil pour accéder");
    expect(html).toContain(`/fr/sous-traitant/devis?organizationId=33333333-3333-4333-8333-333333333333&amp;tab=drafts`);
    expect(html).not.toContain(`/fr/sous-traitant/consultations/${invitationId}`);
  });

  it("ignore l’action-center même après chargement si le snapshot métier est vide", () => {
    const html = renderToStaticMarkup(
      <ProviderHomeBoard
        locale="fr"
        query="?organizationId=33333333-3333-4333-8333-333333333333"
        actionItems={[
          {
            id: "work:1",
            kind: "WORK_ITEM",
            title: "Avenant contractuel à instruire",
            detail: "Command center",
            organizationName: null,
            organizationId: null,
            priority: "HIGH",
            mandatory: true,
            href: "/fr/administration/command-center",
            occurredAt: "2026-11-10T00:00:00Z",
            dueAt: null,
            requiresHumanReview: true,
          },
        ]}
        snapshot={{
          status: "success",
          stage: "qualified",
          profileComplete: true,
          counts: { consultationsDue: 0, quotesInProgress: 0, activeMissions: 0, deliverablesDue: 0, invoicesOutstanding: 0 },
          blockers: [],
          organizationName: "Prestataire · Assurance",
          organizationId: "33333333-3333-4333-8333-333333333333",
          treatItems: [],
          consultations: [],
          capacity: { status: "AVAILABLE", domains: "Assurance", zones: "—" },
          reputation: { published: 0, latest: null },
        }}
      />,
    );
    expect(html).not.toContain("provider-treat-now"); // nothing to do: the objective banner says so
    expect(html).not.toContain("/administration/command-center");
    expect(html).not.toContain("Avenant contractuel");
  });
});

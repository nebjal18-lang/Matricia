import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { ClientsBoard } from "./clients-board";
import { ComplianceBoard,ComplianceDecisionBoard } from "./compliance-boards";
import { OrganizationFicheBoard } from "./organization-fiche";
import { UserFicheBoard } from "./user-fiche";

const orgId = "11111111-1111-4111-8111-111111111111";
const caseId = "77777777-7777-4777-8777-777777777777";

const organization = {
  id: orgId,
  display_name: "Studio Atlas",
  legal_name: "Studio Atlas SARL",
  status: "ACTIVE",
  created_at: "2026-09-01T10:00:00.000Z",
  member_count: 2,
  open_requests: 1,
  open_disputes: 0,
};

const fiche = {
  organization: {
    id: orgId,
    display_name: "Studio Atlas",
    legal_name: "Studio Atlas SARL",
    status: "ACTIVE",
    country_code: "MA",
    created_at: "2026-09-01T10:00:00.000Z",
    updated_at: "2026-09-18T10:00:00.000Z",
    client_compliance_snapshot: {
      case_id: caseId,
      status: "UNDER_REVIEW",
      profile_version: 1,
      document_count: 1,
      verified_document_count: 1,
      currently_verified: false,
      required_actions: [],
    },
  },
  memberships: [{ id: "22222222-2222-4222-8222-222222222222", user_id: "33333333-3333-4333-8333-333333333333", status: "ACTIVE", roles: ["CLIENT_OWNER"] }],
  requests: [{ id: "44444444-4444-4444-8444-444444444444", status: "OPEN", created_at: "2026-09-18T10:00:00.000Z", service_id: "55555555-5555-4555-8555-555555555555" }],
  missions: [],
  disputes: [],
  diagnostics: [],
  subscriptions: [{ id: "66666666-6666-4666-8666-666666666666", status: "TRIAL", plan_version_id: null, current_period_end: null }],
  timeline: [{ at: "2026-09-18T10:00:00.000Z", kind: "REQUEST", label: "Demande ouverte", ref: "r1" }],
  client_request_count: 1,
};

const complianceCase = {
  id: caseId,
  organizationName: "Studio Atlas",
  status: "UNDER_REVIEW" as const,
  profileVersion: 1,
  submittedAt: "2026-09-18T10:00:00.000Z",
  publicReason: null,
  createdAt: "2026-09-10T10:00:00.000Z",
  updatedAt: "2026-09-18T10:00:00.000Z",
  canDecide: true,
  documents: [],
  evidence: [{ type: "REGISTRATION_DOCUMENT" as const, status: "VERIFIED" as const }],
  anomalies: [],
  questions: [],
};

describe("admin actor boards", () => {
  it("compose clients, conformité et fiches sans exemple illustratif", () => {
    const html = [
      renderToStaticMarkup(<ClientsBoard locale="fr" query="" organizations={[organization]} cases={[]} />),
      renderToStaticMarkup(<OrganizationFicheBoard locale="fr" query="" fiche={fiche} />),
      renderToStaticMarkup(<ComplianceBoard locale="fr" query="" cases={[complianceCase]} />),
      renderToStaticMarkup(<ComplianceDecisionBoard locale="fr" query="" item={complianceCase} form={<p>Formulaire réel</p>} />),
    ].join("\n");
    expect(html).toContain("Studio Atlas");
    expect(html).toContain("Tous les clients");
    expect(html).toContain("À faire sur ce dossier");
    expect(html).toContain("Votre décision");
    expect(html).toContain("/fr/administration/entreprises/" + orgId);
    expect(html).toContain("/fr/administration/conformite-clients/" + caseId);
    expect(html).toContain(`/fr/administration/conformite-clients/${caseId}/identite`);
    expect(html).toContain(`href="/fr/administration/conformite-clients/${caseId}"`);
    expect(html).toContain("/fr/administration/entreprises/" + orgId + "/modifier");
    expect(html).not.toContain("admin-chart-grid");
    expect(html).not.toMatch(/exemple illustratif/i);
    const ficheHtml = renderToStaticMarkup(<OrganizationFicheBoard locale="fr" query="" fiche={fiche as never} />);
    expect(ficheHtml).toContain(`href="/fr/administration/conformite-clients/${caseId}"`);
    expect(ficheHtml).toContain("Vérifier l’entreprise");
    expect(ficheHtml).not.toMatch(/href="\/fr\/administration\/conformite-clients(?:\?[^"]*)?"/);
  });

  it("sends the next step of a client to its own file", () => {
    const html = renderToStaticMarkup(
      <ClientsBoard locale="fr" query="" organizations={[organization]} cases={[complianceCase]} />,
    );
    expect(html).toContain(`href="/fr/administration/conformite-clients/${caseId}"`);
    expect(html).toContain("Décider de son dossier");
  });

  it("lists expected pieces instead of a false « not visible » message when none are deposited", () => {
    const pending = {
      ...complianceCase,
      organizationName: "Atlas Conseil",
      status: "DOCUMENTS_REQUIRED" as const,
      evidence: [],
    };
    const html = renderToStaticMarkup(<ComplianceBoard locale="fr" query="" cases={[pending]} />);
    expect(html).toContain("Il manque : Document d’immatriculation · Pouvoir du représentant · Document fiscal");
    expect(html).toContain("Attendre les documents du client");
    expect(html).not.toContain("Aucun justificatif visible");
    expect(html).not.toContain("Aucune pièce déposée");
  });

  it("shows the client's words next to the form that answers them, and no decision before the file is sent", () => {
    const answered = {
      ...complianceCase,
      status: "RESPONSE_RECEIVED" as const,
      anomalies: [{ id: "a1", code: "ICE_MISSING", severity: "CRITICAL" as const, blocking: true, status: "OPEN" as const, messageFr: "Le numéro ICE manque.", messageAr: "المعرف ناقص." }],
      questions: [{ id: "q1", anomalyId: "a1", textFr: "Quel est votre ICE ?", textAr: "ما هو معرفكم؟", expectedDocumentType: null, dueAt: "2026-09-25T10:00:00.000Z", status: "ANSWERED" as const, latestResponse: { version: 1, text: "Le voici en pièce jointe.", submittedAt: "2026-09-19T10:00:00.000Z" } }],
    };
    const html = renderToStaticMarkup(<ComplianceDecisionBoard locale="fr" query="" item={answered} form={<p>Décider</p>} questionForms={{ a1: <p>Demander</p> }} responseForms={{ q1: <p>Accepter</p> }} />);
    for (const text of ["Le numéro ICE manque.", "Ce point empêche la validation.", "Demander", "Quel est votre ICE ?", "Le voici en pièce jointe.", "Accepter", "Décider"]) expect(html).toContain(text);
    expect(html).not.toContain("ICE_MISSING");
    const early = renderToStaticMarkup(<ComplianceDecisionBoard locale="fr" query="" item={{ ...complianceCase, status: "DOCUMENTS_REQUIRED" as const, evidence: [] }} form={<p>Décider</p>} />);
    expect(early).toContain("La décision n’est pas encore possible");
    expect(early).not.toContain("Décider</p>");
  });

  it("hides phase-lab compliance fixtures by default and relabels them when shown", () => {
    const fixture = {
      ...complianceCase,
      organizationName: "P05 E2E A c7d9160c-c012-4926-8165-2aa6646f0f19",
      status: "DOCUMENTS_REQUIRED" as const,
      evidence: [],
    };
    const operational = { ...complianceCase, organizationName: "Atlas Conseil" };
    const marked = { ids: [], names: [fixture.organizationName] };
    const hidden = renderToStaticMarkup(<ComplianceBoard locale="fr" query="" cases={[fixture, operational]} testAccounts={marked} />);
    expect(hidden).toContain("Atlas Conseil");
    expect(hidden).toContain("1 ligne de compte de test masquée.");
    expect(hidden).toContain("fixtures=1");
    expect(hidden).not.toContain("Client test A");
    expect(hidden).not.toContain("P05 A");
    const shown = renderToStaticMarkup(<ComplianceBoard locale="fr" query="?fixtures=1" cases={[fixture, operational]} includeFixtures testAccounts={marked} />);
    expect(shown).toContain("Client test A");
    expect(shown).toContain("Atlas Conseil");
    expect(shown).not.toContain("P05 E2E");
  });

  it("shows a person with their rights in plain words and how to cut their access", () => {
    const userId = "55555555-5555-4555-8555-555555555555";
    const html = renderToStaticMarkup(
      <UserFicheBoard
        locale="fr"
        query=""
        userId={userId}
        fiche={null}
        rows={[{
          userId,
          membershipId: "66666666-6666-4666-8666-666666666666",
          organizationId: orgId,
          organizationName: "Ahmitech Franchise IT",
          roles: ["FRANCHISE_OWNER"],
          status: "ACTIVE",
          updatedAt: null,
          displayName: "Hatim Ahmitech",
          email: "hatim.ahmitech@matricia.test",
          phone: "+212612000004",
          preferredLocale: "fr-MA",
          givenName: "Hatim",
          familyName: "Ahmitech",
          platformRoles: [],
          libraryScopes: ["IT"],
          franchiseScopes: ["IT:HATIM_AHMITECH · MA"],
          accountStatus: "ACTIVE",
          lastSignInAt: "2026-11-12T10:00:00.000Z",
          mfaStatus: "DISABLED",
          sessionCount: 1,
        }]}
      />,
    );
    expect(html).toContain("Hatim Ahmitech");
    expect(html).toContain("hatim.ahmitech@matricia.test");
    expect(html).toContain("Ahmitech Franchise IT");
    expect(html).toContain("Propriétaire franchise");
    expect(html).toContain("Hatim Ahmitech (IT)");
    expect(html).not.toContain("IT:HATIM_AHMITECH");
    expect(html).toContain("Obligatoire, pas activée");
    expect(html).toContain('id="securite-compte"');
    expect(html).toContain("Fermer ses connexions");
    expect(html).not.toMatch(/Identité\s*:/);
  });

  it("requires an explicit organization before suspend/revoke on multi-membership accounts", () => {
    const userId = "55555555-5555-4555-8555-555555555555";
    const orgB = "22222222-2222-4222-8222-222222222222";
    const row = (organizationId: string, organizationName: string, membershipId: string) => ({
      userId,
      membershipId,
      organizationId,
      organizationName,
      roles: ["CLIENT_OWNER"],
      status: "ACTIVE",
      updatedAt: null,
      displayName: "Sara Kadiri",
      email: "sara@matricia.test",
      givenName: "Sara",
      familyName: "Kadiri",
      platformRoles: [],
      libraryScopes: [],
      franchiseScopes: [],
      accountStatus: "ACTIVE",
      mfaStatus: "DISABLED" as const,
      sessionCount: 0,
    });
    const withoutOrg = renderToStaticMarkup(
      <UserFicheBoard
        locale="fr"
        query=""
        userId={userId}
        fiche={null}
        rows={[row(orgId, "Org A", "66666666-6666-4666-8666-666666666661"), row(orgB, "Org B", "66666666-6666-4666-8666-666666666662")]}
      />,
    );
    expect(withoutOrg).toContain("Choisissez d’abord l’entreprise concernée.");
    expect(withoutOrg).not.toContain("Suspendre son accès");
    const withOrg = renderToStaticMarkup(
      <UserFicheBoard
        locale="fr"
        query={`?organizationId=${orgB}`}
        userId={userId}
        fiche={null}
        rows={[row(orgId, "Org A", "66666666-6666-4666-8666-666666666661"), row(orgB, "Org B", "66666666-6666-4666-8666-666666666662")]}
      />,
    );
    expect(withOrg).toContain("Suspendre son accès");
    expect(withOrg).toContain(`value="${orgB}"`);
  });
});

import { readFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompanyBoard, CompanySetup, DiagnosticsBoard, DocumentsBoard, FinancesBoard, MessagesBoard, MissionsBoard, RequestsBoard, SpaceActions } from "./boards";
import type { DocumentBoardRow } from "@/modules/client/data/spaces/documents-view";
import { DisputesBoard } from "./disputes-board";
import { FollowBoard } from "./follow-board";
import { JalonsBoard } from "./milestones-board";
import { RewardsBoard } from "./rewards-board";
import { SecurityBoard } from "./security-board";
import { SubscriptionBoard } from "./subscription-board";
import { getDisputeMessages } from "@/modules/client/screens/litiges/messages";
import { getMissionMessages } from "@/modules/client/screens/missions/messages";
import type { RewardsDashboard } from "@/modules/shared/lib/rewards-referrals-roi/model";
import type { SubscriptionDashboard } from "@/modules/shared/lib/subscriptions/model";

const emptyRewards = {
  organizationId: "00000000-0000-4000-8000-000000000001",
  organizationName: "Client · Communication",
  currentUserId: "00000000-0000-4000-8000-000000000002",
  aal: "aal1",
  canCreateReferral: false,
  canSubmitBaseline: false,
  canReviewSensitive: false,
  canCalculateRoi: false,
  rules: [],
  grants: [],
  links: [],
  conversions: [],
  conversionEvents: [],
  sourceEvents: [],
  approvals: [],
  submissions: [],
  decisions: [],
  baselines: [],
  roiSnapshots: [],
  recommendations: [],
  wallets: [],
} as RewardsDashboard;

const emptySubscription: SubscriptionDashboard = {
  organizationId: "00000000-0000-4000-8000-000000000001",
  organizationName: "Client · Communication",
  plans: [],
  subscription: null,
  capabilities: { canStartTrial: false, canChangePlan: false },
};

describe("client space boards", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["fr", "ar"] as const)("preserves the persisted request detail URL in demo mode (%s)", (locale) => {
    vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", "true"); vi.stubEnv("APP_ENV", "development");
    const href = `/${locale}/client/demandes/real-request?organizationId=real-org`;
    const html = renderToStaticMarkup(<RequestsBoard locale={locale} query="?organizationId=real-org" compareHref={href} rows={[{ id: "real-request", title: "Persisted request", status: "DRAFT", last: "2026-11-19", next: "Open", href, tone: "violet" }]} />);
    expect(html).toContain(href);
    expect(html).toContain("Persisted request");
  });

  it("affiche la conversation réelle au centre hors mode démo", () => {
    vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", "false");
    vi.stubEnv("APP_ENV", "production");
    const html = renderToStaticMarkup(
      <MessagesBoard locale="fr" query="" threads={[{ id: "t1", title: "Clarification devis", meta: "Prestataire protégé", href: "/fr/messagerie?fil=t1" }]} organizationName="Acme">
        <p>conversation réelle</p>
      </MessagesBoard>,
    );
    expect(html).toContain("conversation réelle");
    expect(html).not.toContain("client-ops");
    const disputes = renderToStaticMarkup(
      <DisputesBoard locale="fr" query="" organizationName="Acme" cases={[]} selected={null} messages={getDisputeMessages("fr")} canOpen />,
    );
    expect(disputes).toContain("Aucun litige en cours");
    expect(disputes).toContain("équipe de médiation");
    expect(disputes).not.toContain("Retard de livraison livrables");
  });

  it("aligne le chrome ClientAppShell sur l’accueil (art, FR | AR, marque)", async () => {
    const shell = await readFile(new URL("../../ui/client-app-shell.tsx", import.meta.url), "utf8");
    expect(shell).toContain('/scenes/arch-city.png');
    expect(shell).toContain("brandTagline");
    expect(shell).toContain("brandFooter");
    expect(shell).toContain("languagePair");
    expect(shell).toContain("client-account-named");
    expect(shell).toContain("client-lang-pair");
    expect(shell).toContain("client-shell-topbar");
  });

  it("compose les menus client sur la structure des maquettes", () => {
    vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", "true");
    vi.stubEnv("APP_ENV", "test");
    const html = [
      renderToStaticMarkup(<DiagnosticsBoard locale="fr" questionnaireHref="/fr/client/questionnaires" evolutionHref="/fr/client/diagnostics/evolution" analyseHref="/fr/client/diagnostics#analyse" score={null} ratingLabel={null} libraryScores={[]} findings={[]} opportunities={[]} runs={[]} hasSubmittedAssessment={false} />),
      renderToStaticMarkup(<RequestsBoard locale="fr" query="" compareHref="/fr/client/demandes" rows={[{ id: "x", title: "Demande persistée", status: "Brouillon", last: "Hier", next: "Ouvrir", href: "/fr/client/demandes", tone: "violet" }]} organizationName="Client · Communication" />),
      renderToStaticMarkup(<MissionsBoard locale="fr" query="" />),
      renderToStaticMarkup(<DocumentsBoard locale="fr" query="" />),
      renderToStaticMarkup(<FinancesBoard locale="fr" query="" />),
      renderToStaticMarkup(<CompanyBoard locale="fr" query="" organizationName="Client · Communication" />),
      renderToStaticMarkup(<MessagesBoard locale="fr" query="" threads={[]}><p>conversation réelle</p></MessagesBoard>),
    ].join("\n");
    expect(html).toContain("Vos priorités du moment");
    expect(html).toContain("Ce que Matricia a compris");
    expect(html).toContain("Reprendre le bilan");
    expect(html).toContain("Mes bilans");
    expect(html).not.toContain("Avancez à votre rythme");
    expect(html).not.toContain("Structurer votre organisation");
    expect(html).toContain("Toutes vos demandes");
    expect(html).not.toContain("Demande de démonstration à ignorer");
    expect(html).not.toContain("Conseil stratégique");
    expect(html).toContain("Tous les statuts");
    expect(html).not.toContain("Valider un livrable");
    expect(html).not.toContain("Une collaboration en toute confiance");
    expect(html).not.toContain("Plus loin aujourd’hui, pour demain.");
    expect(html).toContain("Aucune mission en cours");
    expect(html).toContain("Documents récents par dossier");
    expect(html).toContain("Factures Matricia");
    expect(html).toContain("client-kpi-cta");
    expect(html).toContain("Voir mes factures");
    expect(html).toContain("Invitations");
    expect(html).toContain("Profil entreprise");
    expect(html).toContain("Personnes et rôles");
    expect(html).toContain("Client · Communication");
    expect(html).not.toMatch(/exemple illustratif/i);
    expect(html).not.toContain("Contrat de prestation");
    expect(renderToStaticMarkup(<SpaceActions href="/fr/besoin" label="Créer un besoin" />)).toContain("client-cta");
    const disputes = renderToStaticMarkup(
      <DisputesBoard locale="fr" query="" organizationName="Client · Communication" cases={[]} selected={null} messages={getDisputeMessages("fr")} canOpen />,
    );
    expect(disputes).toContain("Aucun litige en cours");
    expect(disputes).toContain("Une question avant d’ouvrir un litige");
    expect(disputes).not.toContain("Retard de livraison livrables");
  });

  it.each(["fr", "ar"] as const)("explique la première étape sans fausse fiche d’entreprise (%s)", (locale) => {
    const html = renderToStaticMarkup(<CompanySetup locale={locale}><p>Formulaire de création</p></CompanySetup>);
    expect(html).toContain(locale === "fr" ? "Ajoutez votre entreprise pour commencer" : "أضيفوا مؤسستكم للبدء");
    expect(html).toContain(locale === "fr" ? "Rejoindre une entreprise existante" : "الانضمام إلى مؤسسة موجودة");
    expect(html).toContain("Formulaire de création");
    expect(html).not.toContain("Raison sociale</small><span>—");
  });

  it("affiche des actions réelles pour une entreprise sélectionnée sans simuler une modification", () => {
    const html = renderToStaticMarkup(<CompanyBoard locale="fr" query="?organizationId=org-1" organizationName="Atlas" profileHref="/fr/client/onboarding?organizationId=org-1" />);
    expect(html).toContain("Atlas");
    expect(html).toContain("Nom affiché");
    expect(html).toContain("/fr/client/onboarding?organizationId=org-1");
    expect(html).toContain("/fr/organisation/roles?organizationId=org-1");
    expect(html).not.toContain("Modifier les informations");
    expect(html).not.toContain("Aucun membre visible");
    expect(html).not.toContain("Sites et centres de coût");
  });

  it("pointe le calcul de santé globale vers #analyse et non l’évolution", () => {
    const html = renderToStaticMarkup(
      <DiagnosticsBoard
        locale="fr"
        questionnaireHref="/fr/client/questionnaires?organizationId=own"
        evolutionHref="/fr/client/diagnostics/evolution?organizationId=own"
        score={null}
        ratingLabel={null}
        libraryScores={[]}
        findings={[]}
        opportunities={[]}
        runs={[]}
        hasSubmittedAssessment
      />,
    );
    expect(html).toContain('href="/fr/client/diagnostics?organizationId=own#analyse">Voir mes priorités');
    expect(html).not.toContain('href="/fr/client/diagnostics/evolution?organizationId=own">Voir mes priorités');
  });

  it("tonifie les priorités diagnostic selon la maquette 01", () => {
    const html = renderToStaticMarkup(
      <DiagnosticsBoard
        locale="fr"
        questionnaireHref="/fr/client/questionnaires"
        evolutionHref="/fr/client/diagnostics/evolution"
        score="72.00"
        ratingLabel="À surveiller"
        libraryScores={[]}
        findings={[
          { id: "a1", title: "Sauvegardes non testées", severity: "HIGH", blocking: true, action: "Plan de reprise", why: "Règle versionnée", href: "/fr/client/diagnostics/run-1", cta: "plan" },
          { id: "a2", title: "Démarches à sécuriser", severity: "MEDIUM", blocking: false, action: "Cadrer le besoin", why: "Pièces incomplètes", href: "/fr/besoin", cta: "need" },
          { id: "a3", title: "Opportunités à activer", severity: "LOW", blocking: false, action: "Voir le plan", why: "Potentiel dormant", href: "/fr/client/diagnostics/run-1", cta: "plan" },
        ]}
        opportunities={[]}
        runs={[{ id: "run-1", title: "12 sept. 2026 · 72.00/100", href: "/fr/client/diagnostics/run-1" }]}
        hasSubmittedAssessment
      />,
    );
    expect(html).toContain('data-tone="peach"');
    expect(html).toContain('data-tone="violet"');
    expect(html).toContain('data-tone="sky"');
    expect(html).toContain("Sauvegardes non testées");
    expect(html).toContain("Décrire mon besoin");
    expect(html).toContain("client-resume-card");
    expect(html).not.toMatch(/exemple illustratif/i);
  });

  it("le chrome client utilise le décor Figma et des CTA violets", async () => {
    const css = await readFile(new URL("../../ui/client-experience.css", import.meta.url), "utf8");
    expect(css).toContain("/scene/pattern-bl.png");
    expect(css).toContain("/scene/medina.svg");
    expect(css).toContain("/scene/pattern-br.png");
    expect(css).toContain(".client-shell-topbar");
    expect(css).toContain(".client-lang-pair");
    expect(css).toContain(".client-account-named");
    expect(css).toContain(".client-collab-banner");
    expect(css).toMatch(/\.client-dark-cta[\s\S]*background:\s*var\(--client-cta\)/);
    expect(css).toContain(".client-compare-grid");
    expect(css).toContain(".client-dispute-layout");
    expect(css).toContain(".client-kpi-cta");
    expect(css).toContain(".client-mission-mast");
    expect(css).toContain(".client-brief-kpis");
    expect(css).toContain(".client-follow-triple");
    expect(css).toContain(".client-wizard");
    expect(css).toContain(".client-home-spark");
    expect(css).toContain(".client-insight-kpi");
    expect(css).toContain(".client-assistance-cue");
  });

  it("affiche les constats réels d’un diagnostic, jamais un exemple", () => {
    const html = renderToStaticMarkup(
      <DiagnosticsBoard
        locale="fr"
        questionnaireHref="/fr/client/questionnaires"
        evolutionHref="/fr/client/diagnostics/evolution"
        score="72.00"
        ratingLabel="À surveiller"
        libraryScores={[{ key: "IT", score: "68.00" }]}
        findings={[{ id: "a1", title: "Sauvegardes non testées", severity: "HIGH", blocking: true, action: "Plan de reprise", why: "Règle de diagnostic versionnée", href: "/fr/client/diagnostics/run-1" }]}
        opportunities={[{ id: "o1", title: "Audit du SI", status: "Détectée", href: "/fr/client/diagnostics/run-1" }]}
        runs={[{ id: "run-1", title: "12 sept. 2026 · 72.00/100", href: "/fr/client/diagnostics/run-1" }]}
        hasSubmittedAssessment
      />,
    );
    expect(html).toContain("72.00/100");
    expect(html).toContain("IT");
    expect(html).toContain("68.00/100");
    expect(html).toContain("Sauvegardes non testées");
    expect(html).toContain("Audit du SI");
    expect(html).toContain("Plan de reprise");
    expect(html).toContain("Évolution des diagnostics");
    expect(html).not.toContain("Structurer votre organisation");
  });

  it("affiche la continuité du bilan : évolution, revalidation et assistance", () => {
    const html = renderToStaticMarkup(
      <DiagnosticsBoard
        locale="fr"
        questionnaireHref="/fr/client/questionnaires"
        evolutionHref="/fr/client/diagnostics/evolution"
        score="72.00"
        ratingLabel="À surveiller"
        libraryScores={[{ key: "IT", score: "68.00" }]}
        findings={[{ id: "a1", title: "Sauvegardes non testées", severity: "HIGH", blocking: true, action: "Plan de reprise", why: "Règle de diagnostic versionnée", href: "/fr/client/diagnostics/run-1" }]}
        opportunities={[{ id: "o1", title: "Audit du SI", status: "Prête pour devis", href: "/fr/client/demandes/nouvelle?opportunityId=o1" }]}
        runs={[{ id: "run-1", title: "12 sept. 2026 · 72.00/100", href: "/fr/client/diagnostics/run-1" }]}
        hasSubmittedAssessment
        continuity={{
          evolution: [{ libraryCode: "IT", score: "72.00", delta: "+2.00", href: "/fr/client/diagnostics/run-1" }],
          expiredAnswerCount: 3,
          expiringAnswerCount: 1,
          questionnaireHref: "/fr/client/questionnaires?session=s1",
          proposedCount: 2,
          reassessmentCount: 1,
          assistanceHref: "/fr/client/diagnostics/assistance",
          solutionsHref: "/fr/client/diagnostics/solutions",
        }}
      />,
    );
    expect(html).toContain("Continuité du bilan");
    expect(html).toContain("+2.00");
    expect(html).toContain("Revalider les réponses expirées");
    expect(html).toContain("Comparer Essentielle / Standard / Avancée");
    expect(html).toContain("Examiner l’assistance");
    expect(html).toContain("/fr/client/demandes/nouvelle?opportunityId=o1");
  });

  it("aligne suivi, jalons, abonnement, récompenses et sécurité sur les maquettes", () => {
    vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", "true");
    vi.stubEnv("APP_ENV", "test");
    const follow = renderToStaticMarkup(<FollowBoard locale="fr" query="" organizationName="Client · Communication" mission={null} />);
    expect(follow).toContain("À traiter maintenant");
    expect(follow).toContain("Mes dossiers en cours");
    expect(follow).toContain("Offres à comparer");
    expect(follow).toContain("Mes demandes et missions");
    expect(follow).toContain("Prochaine décision");
    expect(follow).toContain("Documents et renouvellements");
    expect(follow).not.toMatch(/exemple illustratif/i);
    const jalons = renderToStaticMarkup(<JalonsBoard locale="fr" query="" organizationName="Client · Communication" mission={null} messages={getMissionMessages("fr")} />);
    expect(jalons).toContain("Jalons et livrables");
    expect(jalons).toContain("Diagnostic initial");
    expect(jalons).toContain("Version signée et immuable");
    expect(jalons).not.toContain("Aucun élément disponible.");
    expect(jalons).not.toMatch(/exemple illustratif/i);
    const sub = renderToStaticMarkup(
      <SubscriptionBoard locale="fr" query="" dashboard={emptySubscription} credits={{ balance: "0", unitCode: "CRD", memberCount: 1, boxes: [], operations: [] }} />,
    );
    expect(sub).toContain("Mon abonnement");
    expect(sub).toContain("Mes crédits");
    const rewards = renderToStaticMarkup(<RewardsBoard locale="fr" query="" dashboard={emptyRewards} />);
    expect(rewards).toContain("Mes badges");
    expect(rewards).toContain("Parrainez votre réseau");
    const security = renderToStaticMarkup(
      <SecurityBoard
        locale="fr"
        query=""
        organizationName="Client · Communication"
        security={{ status: "success", factors: [], mfaRequired: false, passwordAllowed: true, currentAal: "aal1", requirementSatisfied: true, matchedRoleCodes: [] }}
        sessions={[]}
        members={[]}
      />,
    );
    expect(security).toContain("Authentification multi-facteurs");
    expect(security).toContain("Inviter un membre");
    expect(security).toContain("Préférences de notification");
    expect(security).toContain("Historique de sécurité");
    expect(security).toContain("Adresse e-mail");
    expect(security).toContain("Profil entreprise");
  });

  it("affiche un vide réel hors mode démo, sans overlay illustratif", () => {
    vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", "false");
    vi.stubEnv("APP_ENV", "production");
    const requests = renderToStaticMarkup(<RequestsBoard locale="fr" query="" compareHref="/fr/client/demandes" rows={[]} organizationName="Acme" />);
    expect(requests).toContain("Toutes vos demandes");
    expect(requests).toContain("Décrire un besoin");
    expect(requests).not.toContain("Conseil stratégique");
    const missions = renderToStaticMarkup(<MissionsBoard locale="fr" query="" organizationName="Acme" />);
    expect(missions).toContain("Aucune mission en cours");
    expect(missions).not.toContain("Valider un livrable");
    const documents = renderToStaticMarkup(<DocumentsBoard locale="fr" query="" organizationName="Acme" documents={[]} />);
    expect(documents).toContain("Documents récents par dossier");
    expect(documents).not.toContain("Contrat de prestation");
    const finances = renderToStaticMarkup(<FinancesBoard locale="fr" query="" organizationName="Acme" />);
    expect(finances).toContain("Factures Matricia");
    expect(finances).toContain("Factures des prestataires");
    expect(finances).toContain("Voir mon abonnement");
    // Frozen at launch: these pages answer 404, so nothing may lead there.
    expect(finances).not.toMatch(/client\/(credits|boxes|recompenses)/u);
    expect(finances).toContain("/fr/client/missions");
    expect(finances).not.toContain("Abonnement Matricia");
    expect(`${requests}${missions}${documents}${finances}`).not.toMatch(/exemple illustratif/i);
  });
});

describe("finances features frozen at launch", () => {
  it("offers credits and rewards only once they are open", () => {
    vi.stubEnv("MATRICIA_OPEN_FEATURES", "CREDITS");
    const html = renderToStaticMarkup(<FinancesBoard locale="fr" query="" />);
    vi.unstubAllEnvs();
    expect(html).toContain("/fr/client/credits");
    expect(html).not.toContain("/fr/client/recompenses");
  });
});

describe("documents board", () => {
  const row = (id: string, patch: Partial<DocumentBoardRow> = {}): DocumentBoardRow => ({ id, title: `${id}.pdf`, type: "Document fiscal", extension: "PDF", folder: null, status: "Privé", tone: "neutral", action: { kind: "download", href: `/api/client/documents/${id}` }, ...patch });
  const expired = row("expire", { status: "Expiré", tone: "peach", action: { kind: "replace", href: "/fr/client/onboarding" } });
  const pending = row("analyse", { status: "Analyse en cours", tone: "sky", action: null });
  const linked = row("lie", { folder: { kind: "missions", label: "Refonte du site", href: "/fr/client/missions/m" } });

  it("lists as tasks only what the client can act on", () => {
    const html = renderToStaticMarkup(<DocumentsBoard locale="fr" query="?organizationId=o" documents={[expired, pending]} sharingRequests={1} />);
    const tasks = html.slice(html.indexOf("documents-a-traiter"), html.indexOf("documents-ajouter"));
    expect(tasks).toContain("expire.pdf");
    expect(tasks).toContain("Répondre à une demande de partage");
    expect(tasks).not.toContain("analyse.pdf");
    expect(html).toContain("Aucune action");
  });

  it("filters linked documents by dossier type and keeps the search in the tabs", () => {
    const recent = (filter: "missions" | "demandes") => { const html = renderToStaticMarkup(<DocumentsBoard locale="fr" query="?organizationId=o" search="lie" documents={[linked, expired]} filter={filter} />); return html.slice(html.indexOf('id="documents-recents"')); };
    expect(recent("missions")).toContain("Refonte du site");
    expect(recent("missions")).not.toContain("expire.pdf");
    expect(recent("missions")).toContain("organizationId=o&amp;q=lie&amp;dossier=contrats#documents-recents");
    expect(recent("demandes")).toContain("n’est lié à un dossier de ce type");
  });

  it("announces the formats the upload really accepts", () => {
    const html = renderToStaticMarkup(<DocumentsBoard locale="fr" query="" />);
    expect(html).toContain("PDF, JPG ou PNG, 10 Mo");
    expect(html).not.toContain("DOCX");
  });
});

describe("server-filtered message pages",()=>{
 it("shows the dossier of the open conversation and never a dead file link",()=>{const html=renderToStaticMarkup(<MessagesBoard locale="fr" query="" serverFiltered threads={[]} open="conversation" context={{title:"Refonte du site",kind:"mission",status:"Contractée",counterpart:"Prestataire protégé",total:4,href:"/fr/client/demandes/r",files:[{id:"a",name:"plan.pdf",href:"/api/internal-messages/attachments/a"},{id:"b",name:"brut.pdf",href:null}]}}><p>fil</p></MessagesBoard>);expect(html).toContain('data-open="conversation"');expect(html).toContain("Toutes les conversations");expect(html).toContain('href="/fr/client/demandes/r"');expect(html).toContain('href="/api/internal-messages/attachments/a"');expect(html).toContain("En cours de contrôle");});
 it("keeps a conversation matched by its private message body even when subject differs",()=>{const html=renderToStaticMarkup(<MessagesBoard locale="fr" query="?organizationId=own" search="texte dans le corps" serverFiltered threads={[{id:"old-thread",title:"Ancien dossier",meta:"Prestataire",href:"/fr/messagerie?fil=old-thread"}]}><p>Conversation disponible</p></MessagesBoard>);expect(html).toContain("Ancien dossier");expect(html).toContain("Conversation disponible");});
 it("shows a failed inbox independently from its healthy open conversation",()=>{const html=renderToStaticMarkup(<MessagesBoard locale="fr" query="" serverFiltered inboxError threads={[]}><p>Conversation disponible</p></MessagesBoard>);expect(html).toContain('role="alert"');expect(html).toContain("Conversation disponible");expect(html).not.toContain("Aucun élément à afficher");});
});

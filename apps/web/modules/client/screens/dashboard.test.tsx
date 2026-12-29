import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentPropsWithoutRef } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: ComponentPropsWithoutRef<"a"> & { href: string }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("@/modules/shared/ui/button", () => ({
  Button: ({ children, ...props }: ComponentPropsWithoutRef<"button">) => <button {...props}>{children}</button>,
}));
vi.mock("@/modules/shared/ui/alert", () => ({
  Alert: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

import { ClientDashboardHome } from "./dashboard";

const summary = {
  total: 2,
  overdue: 0,
  followUpScore: 80,
  byPriority: { CRITICAL: 0, HIGH: 1, MEDIUM: 1, LOW: 0 },
  byKind: { NOTIFICATION: 0, MESSAGE: 1, APPROVAL: 0, EXCEPTION: 0, RISK_REVIEW: 0, WORK_ITEM: 1 },
};

describe("ClientDashboardHome", () => {
  it("compose l’accueil marché avec les données réelles, sans exemple illustratif", () => {
    const html = renderToStaticMarkup(
      <ClientDashboardHome
        locale="fr"
        userEmail="client@example.invalid"
        organizationName="Epitaphe Market"
        selectedOrganizationId="11111111-1111-4111-8111-111111111111"
        selectedQuery="?organizationId=11111111-1111-4111-8111-111111111111"
        alternate="ar"
        search=""
        searchedItems={[{
          id: "a1",
          kind: "WORK_ITEM",
          title: "Comparer 3 propositions",
          detail: "Déploiement de la marque",
          organizationName: "Epitaphe Market",
          organizationId: "11111111-1111-4111-8111-111111111111",
          priority: "HIGH",
          mandatory: true,
          href: "/fr/client/demandes/r1",
          occurredAt: "2026-09-16T08:00:00Z",
          dueAt: null,
          requiresHumanReview: false,
        }]}
        summary={summary as never}
        snapshot={{
          status: "success",
          stage: "active",
          counts: { openRequests: 1, quotesToReview: 2, activeMissions: 0, pendingDecisions: 1, upcomingDue: 1 },
          lastRequestId: "r1",
          organizationName: "Epitaphe Market",
          featuredProject: {
            requestId: "r1",
            title: "Déploiement de la marque",
            status: "QUOTES_RECEIVED",
            createdAt: "2025-03-12T00:00:00Z",
            quoteCount: 2,
            href: "/fr/client/demandes/r1",
            steps: [
              { id: "need", current: false, done: true },
              { id: "consultation", current: false, done: true },
              { id: "quotes", current: true, done: false },
              { id: "contract", current: false, done: false },
              { id: "mission", current: false, done: false },
              { id: "delivery", current: false, done: false },
            ],
          },
          comparison: {
            requestId: "r1",
            href: "/fr/client/demandes/r1",
            description: "Identité et support de lancement",
            columns: [
              { quoteId: "q1", label: "Offre A", durationDays: 42, deliverablesCount: 3, totalMinor: "100000", currency: "MAD", priceRank: 1 },
              { quoteId: "q2", label: "Offre B", durationDays: 56, deliverablesCount: 2, totalMinor: "120000", currency: "MAD", priceRank: 2 },
            ],
          },
          insights: { documentsToReview: 3, nextMilestoneTitle: "Choisir un prestataire", nextMilestoneDue: "2025-03-25T00:00:00Z", messagesToHandle: 2 },
        }}
        membershipSwitcher={<p>Epitaphe Market</p>}
        actionCenterError={false}
        showSignoutError={false}
        contextRejected={false}
        signOutAction={async () => undefined}
        now="2026-09-19T10:00:00Z"
        extras={{ health: { status: "none" }, subscription: { status: "ready", state: "ACTIVE", planCode: "GOLD", periodEnd: "2026-10-01T00:00:00Z", trialDaysLeft: null },
          progress: { status: "ready", months: ["2026-04-01T00:00:00Z", "2026-05-01T00:00:00Z", "2026-06-01T00:00:00Z", "2026-07-01T00:00:00Z", "2026-08-01T00:00:00Z", "2026-09-01T00:00:00Z"], requests: [0, 0, 0, 0, 0, 1], offers: [0, 0, 0, 0, 0, 2], missions: [0, 0, 0, 0, 0, 0] },
          comparison: { status: "ready", offers: [
            { quoteId: "q1", totalMinor: "100000", currency: "MAD", durationDays: 42, deliverablesCount: 3, bars: { price: 83, duration: 75, deliverables: 100 } },
            { quoteId: "q2", totalMinor: "120000", currency: "MAD", durationDays: 56, deliverablesCount: 2, bars: { price: 100, duration: 100, deliverables: 67 } },
          ] },
        }}
      />,
    );

    expect(html).toContain("Bonjour, Epitaphe Market.");
    expect(html).toContain("À traiter maintenant");
    expect(html).toContain("id=\"a-traiter\"");
    expect(html).toContain("Déploiement de la marque");
    expect(html).toContain("2 propositions reçues");
    expect(html).toContain("3 points à examiner");
    expect(html).toContain("L’avancement de vos projets");
    expect(html).toContain("Comparer ce qui compte");
    expect(html).toContain("42 jours");
    expect(html).toContain("Choisir un prestataire");
    expect(html).toContain("Calendrier");
    expect(html).toContain("Santé de l’entreprise");
    expect(html).toContain("Faire mon prédiagnostic");
    expect(html).toContain("Abonnement GOLD");
    expect(html).toContain("Bilan &amp; priorités");
    expect(html).toContain("Ouvrir le menu");
    expect(html).not.toMatch(/exemple illustratif/i);
    expect(html).not.toContain("Le Maroc avance avec ses entreprises");
    expect(html).not.toContain("/fr/client/actions");
    for (const path of ["/fr/client/diagnostics", "/fr/client/demandes", "/fr/client/missions", "/fr/client/finances", "/fr/organisation", "/fr/client/litiges", "/fr/client/recherche"]) expect(html).toContain(path);
    for (const path of ["/fr/client/favoris", "/fr/client/credits", "/fr/client/recompenses"]) expect(html).not.toContain(path);
  });

  it("shows a single 3-step welcome when everything is empty", () => {
    const html = renderToStaticMarkup(
      <ClientDashboardHome
        locale="ar"
        userEmail={null}
        organizationName="Atlas"
        selectedOrganizationId="o"
        selectedQuery=""
        alternate="fr"
        search=""
        searchedItems={[]}
        summary={summary as never}
        snapshot={{ status: "success", stage: "new", counts: { openRequests: 0, quotesToReview: 0, activeMissions: 0, pendingDecisions: 0, upcomingDue: 0 }, lastRequestId: null, organizationName: "Atlas", featuredProject: null, comparison: null, insights: { documentsToReview: 0, nextMilestoneTitle: null, nextMilestoneDue: null, messagesToHandle: 0 } }}
        membershipSwitcher={null}
        actionCenterError={false}
        showSignoutError={false}
        contextRejected={false}
        signOutAction={async () => undefined}
        now="2026-12-04T10:00:00Z"
        extras={{ health: { status: "none" }, subscription: { status: "none", canStartTrial: true }, progress: { status: "unavailable" }, comparison: { status: "none" } }}
      />,
    );
    expect(html).toContain("مرحباً بكم في ماتريسيا");
    expect(html).not.toContain("للمعالجة الآن");
    expect(html).toContain("/ar/client/diagnostics");
  });
});

import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DiagnosticPriority } from "@/modules/client/data/spaces/diagnostics-view";
import { DiagnosticsBoard } from "./diagnostics-board";

type Props = ComponentProps<typeof DiagnosticsBoard>;
const base: Props = {
  locale: "fr", latest: null, priorities: [], openCount: 0, blockingCount: 0, activity: null, hasSubmittedAssessment: false, draft: null, history: [], filter: "all", indicativeCount: 0,
  filterHrefs: { all: "/fr/client/diagnostics?organizationId=org&kind=all", complete: "/fr/client/diagnostics?organizationId=org&kind=complete", indicative: "/fr/client/diagnostics?organizationId=org&kind=indicative" },
  hrefs: { questionnaire: "/q?o=org", evolution: "/evolution?o=org", solutions: "/solutions?o=org", assistance: "/assistance?o=org", profile: "/profil?o=org" },
};
const latest = { score: "62", rating: "À surveiller", date: "19 déc. 2026", href: "/run?o=org" };
const priority = (id: string, over: Partial<DiagnosticPriority> = {}): DiagnosticPriority => ({ id, title: `Priorité ${id}`, finding: "Texte publié", severity: "HIGH", blocking: false, action: "Action publiée", why: "Raison publiée", cta: "plan", href: `/p/${id}`, ...over });
const row = { id: "full", title: "Bilan complet importé", score: "62", rating: "À surveiller", current: true, href: "/fr/full" };
const render = (over: Partial<Props>) => renderToStaticMarkup(<DiagnosticsBoard {...base} {...over} />);

describe("DiagnosticsBoard", () => {
  it("starts with the questionnaire and shows no invented priority", () => {
    const html = render({});
    expect(html).toContain("Commencer le questionnaire");
    expect(html).toContain("Aucun bilan calculé pour le moment");
    expect(html).toContain("À préciser dans la fiche de votre entreprise");
    expect(html).not.toContain("/100");
    expect(html).not.toContain("client-dg-priorities");
    expect(html).not.toContain("Reprendre le bilan");
  });

  it("leads to the analysis form, placed first, once answers are submitted", () => {
    const html = render({ hasSubmittedAssessment: true, analysis: <p>formulaire</p> });
    expect(html).toMatch(/href="#analyse"[^>]*>Voir mes priorités/u);
    expect(html.indexOf("formulaire")).toBeLessThan(html.indexOf("Mes bilans"));
    const computed = render({ latest, analysis: <p>formulaire</p> });
    expect(computed.indexOf("formulaire")).toBeGreaterThan(computed.indexOf("Mes bilans"));
  });

  it("shows three priorities like the mockup and links to the others", () => {
    const html = render({ latest, openCount: 5, blockingCount: 1, activity: "Conseil", priorities: [priority("1", { blocking: true, cta: "need" }), priority("2", { cta: "request" }), priority("3"), priority("4"), priority("5")] });
    for (const text of ["Constat", "Impact", "Action recommandée", "Pourquoi cette priorité", "bloque la suite", "Décrire mon besoin", "Voir ma demande", "Voir le plan d’action", "Voir les 2 autres priorités", "5 points à traiter, dont 1 bloquant", "Conseil", "62/100"]) expect(html).toContain(text);
    expect(html).not.toContain("Priorité 4");
  });

  it("tells an unreadable report from a report without finding", () => {
    expect(render({ latest })).toContain("Ce bilan ne relève aucun point à traiter.");
    const failed = render({ latest, detailFailed: true });
    expect(failed).toContain("momentanément indisponible");
    expect(failed).not.toContain("Aucun point à traiter");
  });

  it("resumes a draft with its real progress", () => {
    const html = render({ draft: { answered: 4, total: 10, href: "/q?session=s" } });
    expect(html).toContain("Reprendre le bilan");
    expect(html).toContain("4 réponses sur 10");
    expect(html).toContain('href="/q?session=s"');
    expect(html).not.toContain("Commencer le questionnaire");
  });

  it("keeps the tenant and the selected filter on the history links", () => {
    const html = render({ filter: "complete", indicativeHistory: <p>Prédiagnostic importé</p>, indicativeCount: 1 });
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/fr\/client\/diagnostics\?organizationId=org&amp;kind=complete"/u);
    expect(html).not.toContain("Prédiagnostic importé");
    expect(html).toContain("Aucun bilan complet sur cette page");
  });

  it("separates online intakes from full reports in Arabic", () => {
    const html = render({ locale: "ar", filter: "indicative", history: [row], indicativeHistory: <p>Prédiagnostic importé</p>, indicativeCount: 1 });
    expect(html).toContain("Prédiagnostic importé");
    expect(html).not.toContain("Bilan complet importé");
    expect(html).toContain("تقييم أولي عبر الإنترنت");
  });

  it("does not present a loading failure as an empty history", () => {
    const html = render({ filter: "complete", historyFailed: true, pagination: <p>Historique indisponible</p> });
    expect(html).toContain("Historique indisponible");
    expect(html).not.toContain("Aucun bilan complet");
  });
});

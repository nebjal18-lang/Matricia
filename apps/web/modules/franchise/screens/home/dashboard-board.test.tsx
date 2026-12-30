import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FranchiseDashboardModel } from "@/modules/franchise/data/home/dashboard-model";
import type { FranchiseHomeOverview } from "@/modules/franchise/data/home/overview";
import { FranchiseDashboardBoard } from "./dashboard-board";

const action = { label: "Corriger", href: "/fr/franchise/validations/corrections", help: "Lisez le commentaire.", steps: ["Ouvrir", "Corriger", "Soumettre"] };
const create = (label: string, path: string) => ({ label, href: `/fr/franchise/${path}`, help: "Créé en brouillon.", steps: ["Remplir"] });

const model: FranchiseDashboardModel = {
  activation: { available: true, complete: true, steps: [] },
  priorities: [{ key: "returns", tone: "action", title: "1 élément renvoyé en correction", detail: "Lisez le commentaire.", action }],
  library: {
    href: "/fr/franchise/bibliotheque", services: 41, questionnaires: 3, rules: 2, questions: 600,
    versions: { drafts: 4, inReview: 3, returns: 1, published: 43 }, missing: [],
    actions: [create("Créer un service", "services/nouveau"), create("Créer un questionnaire", "questionnaires/nouveau"), create("Créer une règle", "regles/nouvelle")],
  },
  score: null, network: null, operations: null, finance: null, recent: [], unavailable: ["CRM", "FINANCE"],
} as unknown as FranchiseDashboardModel;

const overview: FranchiseHomeOverview = {
  journey: (["services", "questionnaires", "rules", "simulation", "submission", "publication", "answers"] as const).map((id, index) => ({ id, state: index < 6 ? "done" : "current", value: index === 6 ? null : 1 })),
  queue: { total: 9, rows: [{ id: "s", kind: "SERVICE", title: "Signalétique", version: "v1", french: true, arabic: false, state: "RETURNED", next: "FIX", comment: "Ajoutez l’arabe.", href: "/fr/franchise/services/s" }] },
  progress: { status: "unavailable" },
  territory: { fr: "Souss-Massa", ar: "سوس ماسة" },
};

const render = (locale: "fr" | "ar", overrides: Partial<FranchiseDashboardModel> = {}) => renderToStaticMarkup(
  <FranchiseDashboardBoard locale={locale} query="?organizationId=o" title="Pilotez votre franchise" lead="Vos priorités." status="Tâches prioritaires : 1" model={{ ...model, ...overrides }} overview={overview} libraryName="Communication" />,
);

describe("FranchiseDashboardBoard", () => {
  it("follows the home mockup: four states, seven steps, work queue, quick actions and mandate", () => {
    const html = render("fr");
    expect(html.match(/<h1>/gu)).toHaveLength(1);
    for (const text of ["Brouillons à compléter", "Soumissions en validation", "Retours Matricia", "Versions publiées", "File de travail", "Périmètre du mandat", "Rappels importants", "Actions rapides", "Activité récente"]) expect(html).toContain(text);
    expect(html.match(/data-state="/gu)).toHaveLength(7);
    expect(html).toContain("41 services");
    expect(html).toContain("1 contenu affiché sur 9");
    expect(html).toContain("Ajoutez l’arabe.");
    // The returned content is already the first line of the queue, with its steps: no second card for it.
    expect(html).not.toContain("À traiter maintenant");
    expect(html).toContain("<summary>Étapes : corriger</summary>");
    expect(html).toContain('href="/fr/franchise/validations/corrections?organizationId=o"');
  });

  it("puts the first priority beside its button and keeps its steps folded under the card", () => {
    const html = render("fr");
    expect(html).toContain('role="status">1 élément renvoyé en correction<');
    expect(html).toContain("franchise-assist-guide");
    expect(render("fr", { priorities: [] })).toContain('role="status">Tâches prioritaires : 1<');
  });

  it("says what could not be read instead of showing zeros", () => {
    const html = render("fr");
    expect(html.match(/Ces données sont momentanément indisponibles/gu)?.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain("Donnée indisponible");
    expect(html).not.toContain("Votre premier score");
  });

  it("is fully translated in Arabic", () => {
    const html = render("ar");
    expect(html).toContain("قائمة العمل");
    expect(html).toContain("سوس ماسة");
    expect(html).not.toContain("File de travail");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { scorePrediagnostic, type PrediagnosticRules } from "@matricia/prediagnostic-engine";
import rulesSource from "@matricia/prediagnostic-engine/rules/v1.json";
import { PrediagnosticScore } from "./prediagnostic-score";

const rules = rulesSource as unknown as PrediagnosticRules;
const state = { sector: "SERV", size: "TPE", domain: "finance", generalAnswers: [{ question: "G-IT", option: "UNKNOWN" }], answers: [{ question: "ACC-S1", option: "b" }] } as const;
const render = (locale: "fr" | "ar", value = scorePrediagnostic(rules, state)) =>
  renderToStaticMarkup(<PrediagnosticScore locale={locale} score={value} domainName={(id) => `domain:${id}`} />);

describe("prediagnostic score out of 100", () => {
  it("writes the overall note, its band and the seven dimensions", () => {
    const html = render("fr");
    expect(html).toContain("25 / 100");
    expect(html).toContain("Critique");
    expect(html).toContain("1 domaine évalué sur 7");
    expect(html.match(/data-dimension=/gu)).toHaveLength(7);
    expect(html).toContain("À confirmer");
    expect(html).toContain("Non évalué");
  });

  it("asks for more answers instead of showing a note that nothing supports", () => {
    const html = render("fr", scorePrediagnostic(rules, { ...state, answers: [{ question: "ACC-S1", option: "UNKNOWN" }] }));
    expect(html).not.toContain("/ 100");
    expect(html).toContain("Il manque des réponses certaines pour donner une note.");
  });

  it("is written in Arabic", () => {
    const html = render("ar");
    expect(html).toContain("تقييمكم");
    expect(html).toContain("حرج");
  });
});

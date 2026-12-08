import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import rulesSource from "@matricia/prediagnostic-engine/rules/v1.json";

vi.mock("./actions", () => ({
  decidePrediagnosticRulesAction: vi.fn(), importPrediagnosticRulesAction: vi.fn(), proposePrediagnosticThresholdsAction: vi.fn(),
}));
import type { RuleVersionRow } from "@/modules/admin/data/prediagnostic-rules/model";
import { simulatePrediagnostic } from "@/modules/admin/data/prediagnostic-rules/simulate";
import { PrediagnosticRulesScreen } from "./screen";

const rules = rulesSource as unknown as PrediagnosticRules;
const live: RuleVersionRow = {
  id: "00000000-0000-4000-8000-000000000001", version: 1, contentHash: "0".repeat(64), effectiveFrom: "2026-12-06T00:00:00Z", reason: "Contenu validé par Jalil-NEOXA",
  proposedAt: "2026-12-06T00:00:00Z", proposedByMe: false, status: "APPROVED",
  decision: { decision: "APPROVED", effectiveAt: "2026-12-06T00:00:00Z", reason: "Version initiale validée", decidedAt: "2026-12-06T00:00:00Z", decidedByMe: false },
};
const pending = (proposedByMe: boolean): RuleVersionRow => ({ ...live, id: "00000000-0000-4000-8000-000000000002", version: 2, reason: "Seuil de questions relevé", proposedByMe, status: "PENDING", decision: null });
const render = (versions: RuleVersionRow[], canWrite = true, locale: "fr" | "ar" = "fr") => renderToStaticMarkup(
  <PrediagnosticRulesScreen locale={locale} dashboard={{ versions, live: { version: 1, rules }, canWrite }} result={null} issues={null} simulator={null} measure={null} />,
);

describe("PrediagnosticRulesScreen", () => {
  it("lets another administrator decide a pending version, never its proposer", () => {
    const other = render([pending(false), live]);
    expect(other).toContain("Version 2 à valider");
    expect(other).toContain('value="approve"');
    expect(other).toContain("Une version attend déjà une décision");
    const own = render([pending(true), live]);
    expect(own).toContain("data-own-version");
    expect(own).not.toContain('value="approve"');
  });

  it("offers a new version only when nothing is pending and the role allows it", () => {
    expect(render([live])).toContain("Ajuster les seuils");
    const readOnly = render([live], false, "ar");
    expect(readOnly).toContain("قراءة فقط");
    expect(readOnly).not.toContain("Ajuster les seuils");
  });

  it("shows each simulated step with its scores and the next answers to choose", () => {
    const input = { domain: "finance" as const, sector: "COMM", size: "TPE", answers: [{ question: "ACC-S1", option: "b" }] };
    const html = renderToStaticMarkup(<PrediagnosticRulesScreen locale="fr" dashboard={{ versions: [live], live: { version: 1, rules }, canWrite: true }} result="PROPOSED" issues={null}
      simulator={{ version: 1, rules, input, result: simulatePrediagnostic(rules, input) }}
      measure={{ periodDays: 90, data: { period_days: 90, follow_days: 60, saved: 3, needs: [{ service: "ACC-CLEANUP", level: "NET", detected: 3, same_service: 1, other_service: 1, no_request: 1 }], questions: [{ question: "ACC-S1", answered: 3, unknown: 2, none: 1 }] } }} />);
    expect(html).toContain('data-sim-step="1"');
    expect(html).toContain('data-service="ACC-CLEANUP"');
    expect(html).toContain("data-sim-option=");
    expect(html).toContain("r=ACC-S1%3Ab%2C");
    expect(html).toContain("Version proposée.");
  });
});

describe("PrediagnosticRulesScreen measure", () => {
  it("shows what clients did after each detected need and the questions to rephrase", () => {
    const html = renderToStaticMarkup(<PrediagnosticRulesScreen locale="fr" dashboard={{ versions: [live], live: { version: 1, rules }, canWrite: false }} result={null} issues={null} simulator={null}
      measure={{ periodDays: 90, data: { period_days: 90, follow_days: 60, saved: 3, needs: [{ service: "ACC-CLEANUP", level: "NET", detected: 3, same_service: 1, other_service: 1, no_request: 1 }], questions: [{ question: "ACC-S1", answered: 3, unknown: 2, none: 1 }] } }} />);
    expect(html).toContain('data-measure-saved="3"');
    expect(html).toContain('data-measure-need="ACC-CLEANUP"');
    expect(html).toContain('data-measure-question="ACC-S1"');
    expect(html).toContain("ne modifient jamais les poids");
    const empty = renderToStaticMarkup(<PrediagnosticRulesScreen locale="ar" dashboard={{ versions: [live], live: { version: 1, rules }, canWrite: false }} result={null} issues={null} simulator={null}
      measure={{ periodDays: 30, data: { period_days: 30, follow_days: 60, saved: 0, needs: [], questions: [] } }} />);
    expect(empty).toContain("data-measure-empty");
  });
});

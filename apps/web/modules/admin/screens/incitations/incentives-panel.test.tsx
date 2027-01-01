import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it,vi } from "vitest";
import type { AdminIncentives } from "@/modules/admin/data/incentives/server-repository";
import { checklistItems,emptyChecklistRow } from "./checklist-items";
import { IncentivesPanel } from "./incentives-panel";
import { codeFromName } from "./shared";

vi.mock("./actions", () => ({ createPolicy: vi.fn(), createRule: vi.fn(), decideBadge: vi.fn(), evaluateBadge: vi.fn(), publishChecklist: vi.fn(), refreshReputation: vi.fn() }));

const at = "2026-12-19T19:09:47Z";
const data: AdminIncentives = {
  organizations: [{ id: "org-1", display_name: "Atlas Print", kind: "PROVIDER" }],
  rules: [{ id: "rule-1", rule_code: "WELCOME_CLIENT", version_number: 1, status: "DRAFT", trigger_event: "REFERRAL.ACTIVE", audience_type: "REFERRED_CLIENT", bonus_credits: "30", per_recipient_cap_credits: "30", global_cap_credits: "3000", window_days: 90, cooldown_hours: 24, credit_validity_days: 180, requires_approval: true, effective_from: at, effective_until: null, change_reason: "Aider un nouveau client." }],
  policies: [{ id: "policy-1", badge_code: "TRUSTED_PROVIDER", version_number: 1, label_fr: "Fournisseur de confiance", label_ar: "مزود موثوق", dimension: "OVERALL", minimum_basis_points: 8000, minimum_evidence_count: 5, effective_from: at, effective_until: null }],
  evaluations: ["waiting", "published"].map((id) => ({ id, provider_organization_id: "org-1", service_id: null, badge_policy_id: "policy-1", evaluation_version: 1, eligible: true, evaluated_basis_points: 8865, evaluated_at: at })),
  decisions: [{ id: "decision-1", evaluation_id: "published", decision_version: 1, action: "PUBLISHED" }],
  reputations: [{ id: "reputation-1", provider_organization_id: "org-1", service_id: null, version_number: 1, overall_basis_points: 8865, evidence_count: 6, calculated_at: at }],
  reputationPolicies: [{ policy_version: "PROVIDER-REPUTATION-V1", effective_from: at, effective_until: null }],
  serviceVersions: [{ id: "version-1", service_id: "service-1", version: 1, name_fr: "Impression", name_ar: "طباعة" }],
};
const keys = { rule: "k1", policy: "k2", evaluate: "k3", refresh: "k4", checklist: "k5", decisions: { waiting: "k6", published: "k7" } };
const render = (locale: "fr" | "ar", d = data) => renderToStaticMarkup(<IncentivesPanel locale={locale} d={d} keys={keys} />);

describe("badges and referrals", () => {
  it("shows names and percentages, never codes or basis points", () => {
    const visible = render("fr").replace(/<[^>]*>/gu, " ");
    for (const word of ["Atlas Print", "Fournisseur de confiance", "Client parrainé", "Badges à décider"]) expect(visible).toContain(word);
    expect(visible).toMatch(/88,65\s?%/u);
    expect(visible).not.toMatch(/8865|10000|JSON|TRUSTED_PROVIDER|REFERRED_CLIENT|PROVIDER-REPUTATION/u);
  });
  it("offers to publish what waits and to remove what is published", () => {
    const html = render("fr");
    expect(html.match(/name="action" value="PUBLISHED"/gu)).toHaveLength(1);
    expect(html.match(/name="action" value="REVOKED"/gu)).toHaveLength(1);
  });
  it("says that a rule waiting for an event nobody records gives nothing", () => expect(render("fr")).toContain("cette règle ne donne rien"));
  it("explains an empty page in both languages", () => {
    const empty = { ...data, rules: [], policies: [], evaluations: [], decisions: [], reputations: [] };
    expect(render("fr", empty)).toContain("Aucun badge proposé");
    expect(render("ar", empty)).toContain("لا توجد شارات متاحة");
  });
  it("turns a name into a stable identifier", () => expect(["Bienvenue client", " 2 · Été à l’essai ", "مرحبا"].map((name) => codeFromName(name))).toEqual(["BIENVENUE_CLIENT", "ETE_A_L_ESSAI", ""]));
  it("builds points with every field the register requires", () => {
    const row = { ...emptyChecklistRow(4), labelFr: " Vérifier ", labelAr: "تحقق", helpFr: "Comparer la preuve.", helpAr: "قارن الدليل." };
    expect(checklistItems([row, { ...row, key: 9, proofs: ["DOCUMENT"] }])).toEqual([
      { key: "POINT_1", label_fr: "Vérifier", label_ar: "تحقق", instructions_fr: "Comparer la preuve.", instructions_ar: "قارن الدليل.", proof_required: false, proof_types: [] },
      { key: "POINT_2", label_fr: "Vérifier", label_ar: "تحقق", instructions_fr: "Comparer la preuve.", instructions_ar: "قارن الدليل.", proof_required: true, proof_types: ["DOCUMENT"] },
    ]);
  });
});

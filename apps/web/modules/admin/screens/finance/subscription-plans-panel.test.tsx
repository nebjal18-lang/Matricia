import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SubscriptionPlansPanel } from "./subscription-plans-panel";

vi.mock("./subscription-plans-actions", () => ({ proposeSubscriptionPlanAction: vi.fn(), decideSubscriptionPlanAction: vi.fn() }));

const actor = "fb422000-0000-4000-8000-000000000001", other = "fb422000-0000-4000-8000-000000000002";
const proposal = (id: string, createdBy: string) => ({ id, plan_code: "GOLD" as const, currency: "MAD", monthly_price_minor: "59900", annual_price_minor: "599000", monthly_credit_grant: "45", core_allocation_basis_points: 8000, valid_from: "2026-12-04", reason: "Offre d’exemple", content_hash: "a".repeat(64), status: "DRAFT" as const, created_by: createdBy, created_at: "2026-12-04T10:00:00Z", decided_by: null, decided_at: null, decision_reason: null, published_version_id: null });

describe("subscription plans panel", () => {
  for (const locale of ["fr", "ar"] as const) {
    it("pre-fills the fictitious sample and explains it when nothing is published in " + locale, () => {
      const html = renderToStaticMarkup(<SubscriptionPlansPanel locale={locale} data={{ actor_id: actor, current: [], proposals: [] }} proposeKey="00000000-0000-4000-8000-000000000001" decisionKeys={{}} today="2026-12-04"/>);
      expect(html).toContain('role="note"');
      expect(html).toContain('value="299.00"');
      expect(html).toContain('name="idempotencyKey"');
      expect(html).not.toContain("PREMIUM<");
    });
    it("offers the decision only to an independent reviewer in " + locale, () => {
      const data = { actor_id: actor, current: [], proposals: [proposal("fb422000-0000-4000-8000-0000000000a1", actor), proposal("fb422000-0000-4000-8000-0000000000a2", other)] };
      const html = renderToStaticMarkup(<SubscriptionPlansPanel locale={locale} data={data} proposeKey="00000000-0000-4000-8000-000000000001" decisionKeys={{ "fb422000-0000-4000-8000-0000000000a2": { approve: "00000000-0000-4000-8000-000000000002", reject: "00000000-0000-4000-8000-000000000003" } }} today="2026-12-04"/>);
      expect(html.match(/value="approve"/gu)?.length).toBe(1);
      expect(html).toContain('value="fb422000-0000-4000-8000-0000000000a2"');
      expect(html).not.toContain('name="proposalId" value="fb422000-0000-4000-8000-0000000000a1"');
    });
  }
});

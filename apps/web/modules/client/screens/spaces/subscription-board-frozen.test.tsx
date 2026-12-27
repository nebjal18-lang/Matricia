import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SubscriptionDashboard } from "@/modules/shared/lib/subscriptions/model";
import { SubscriptionBoard } from "./subscription-board";

const dashboard: SubscriptionDashboard = { organizationId: "test", organizationName: "Test", plans: [], subscription: null, capabilities: { canStartTrial: false, canChangePlan: false } };
const credits = { available: true, balance: "120", unitCode: "CR", memberCount: 4, boxes: [{ id: "b1", name: "Box Pilote", budget: "50 crédits", href: "/fr/client/credits" }], operations: [] };

describe("abonnement : crédits et Boxes gelés au lancement", () => {
  it.each(["fr", "ar"] as const)("ne montre ni onglet, ni section, ni lien vers les crédits quand ils sont gelés (%s)", (locale) => {
    const html = renderToStaticMarkup(<SubscriptionBoard locale={locale} query="?organizationId=test" dashboard={dashboard} credits={credits} showCredits={false} />);
    expect(html).not.toContain("#credits");
    expect(html).not.toContain("#boxes");
    expect(html).not.toContain('id="credits"');
    expect(html).not.toContain('id="boxes"');
    expect(html).not.toContain("/client/credits");
    expect(html).not.toContain("Box Pilote");
    expect(html).toContain("#abonnement");
    expect(html).toContain('id="factures"');
  });

  it.each(["fr", "ar"] as const)("affiche crédits et Boxes dès qu'ils sont ouverts (%s)", (locale) => {
    const html = renderToStaticMarkup(<SubscriptionBoard locale={locale} query="?organizationId=test" dashboard={dashboard} credits={credits} showCredits />);
    expect(html).toContain("#credits");
    expect(html).toContain("#boxes");
    expect(html).toContain('id="credits"');
    expect(html).toContain('id="boxes"');
    expect(html).toContain("Box Pilote");
  });
});

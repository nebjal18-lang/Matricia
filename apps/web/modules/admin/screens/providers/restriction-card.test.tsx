import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("./actions", () => ({ decideRestriction: vi.fn() }));
import { RestrictionCard } from "./restriction-card";

const provider = { organizationId: "11111111-1111-4111-8111-111111111111", organizationName: "Cabinet Test", companyStatus: "VERIFIED", overallStatus: "RESTRICTED", partnerContractStatus: "SIGNED", rowVersion: 3 };
const key = "22222222-2222-4222-8222-222222222222";

describe("RestrictionCard", () => {
  it("affiche une décision humaine avec preuves obligatoires en français", () => {
    const html = renderToStaticMarkup(<RestrictionCard provider={provider} locale="fr" keyValue={key} />);
    expect(html).toContain("Restreindre ou lever une restriction");
    expect(html).toContain("Lever la restriction");
    expect(html).toContain("La levée n’est jamais automatique");
    expect(html).toContain('name="evidenceRefs"');
    expect(html).toContain(`name="organizationId" value="${provider.organizationId}"`);
    expect(html).toContain(`name="idempotencyKey" value="${key}"`);
    expect(html).toMatch(/<textarea[^>]*name="evidenceRefs"[^>]*required/u);
  });
  it("affiche les mêmes champs en arabe", () => {
    const html = renderToStaticMarkup(<RestrictionCard provider={provider} locale="ar" keyValue={key} />);
    expect(html).toContain("فرض قيد أو رفعه");
    expect(html).toContain("رفع القيد");
    expect(html).toContain('name="restrictionType"');
    expect(html).not.toContain("Restreindre");
  });
});

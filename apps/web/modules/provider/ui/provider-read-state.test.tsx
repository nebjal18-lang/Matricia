import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";

const organizations = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Atlas Services" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Nour Logistique" },
];

describe("ProviderReadState organization choice", () => {
  it("renders one clickable card per organization, scoped to the same page", () => {
    const html = renderToStaticMarkup(
      <ProviderReadState
        locale="fr"
        state="choose-organization"
        retryHref="/fr/sous-traitant/qualification?workspace=provider"
        organizations={organizations}
      />,
    );
    expect(html).toContain('href="/fr/sous-traitant/qualification?organizationId=11111111-1111-4111-8111-111111111111&amp;workspace=provider"');
    expect(html).toContain('href="/fr/sous-traitant/qualification?organizationId=22222222-2222-4222-8222-222222222222&amp;workspace=provider"');
    expect(html.match(/provider-org-choice"/g)?.length).toBe(2);
    expect(html).toContain("Atlas Services");
    expect(html).not.toContain("#provider-organization-selector");
  });

  it("falls back to the selector anchor when no organization list is given", () => {
    const html = renderToStaticMarkup(
      <ProviderReadState locale="fr" state="choose-organization" retryHref="/fr/sous-traitant/missions" />,
    );
    expect(html).toContain('href="#provider-organization-selector"');
    expect(html).not.toContain("provider-org-choice");
  });

  it("renders Arabic copy for the card action", () => {
    const html = renderToStaticMarkup(
      <ProviderReadState locale="ar" state="choose-organization" retryHref="/ar/sous-traitant/missions" organizations={organizations.slice(0, 1)} />,
    );
    expect(html).toContain("فتح ملف هذه المؤسسة");
    expect(html).toContain('href="/ar/sous-traitant/missions?organizationId=11111111-1111-4111-8111-111111111111&amp;workspace=provider"');
  });
});

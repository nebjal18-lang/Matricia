import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { computeProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";
import { QualificationOverview } from "./qualification-overview";

const complete = { profileExists: true, overallStatus: "ACTIVE", serviceCount: 1, regionCount: 1, documentCount: 3, capacityDeclared: true, questionnaire: null, partnerContractStatus: "SIGNED", activeMissions: 0 };
const render = (input: typeof complete, locale: "fr" | "ar" = "fr") => renderToStaticMarkup(<QualificationOverview locale={locale} query="" progress={computeProviderQualificationProgress(input)} />);

describe("QualificationOverview", () => {
  it("never tells an accepted company with open steps that it receives requests", () => {
    const html = render({ ...complete, regionCount: 0 });
    expect(html).toContain("Entreprise acceptée, dossier à compléter");
    expect(html).not.toContain("Vous recevez les demandes");
    expect(render({ ...complete, regionCount: 0 }, "ar")).toContain("مؤسسة مقبولة");
  });

  it("sends a restricted company to the contact page", () => {
    const html = render({ ...complete, overallStatus: "SUSPENDED" });
    expect(html).toContain('href="/fr/contact"');
    expect(html).not.toContain("/sous-traitant/messages");
  });

  it("confirms the qualified folder once every step is done", () => {
    const html = render(complete);
    expect(html).toContain("Dossier qualifié");
    expect(html).toContain("Vous recevez les demandes");
  });
});

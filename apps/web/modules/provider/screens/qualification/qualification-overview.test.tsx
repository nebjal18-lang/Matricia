import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { computeProviderQualificationProgress, type ProviderQualificationProgressInput } from "@/modules/provider/data/qualification/progress";
import { QualificationOverview } from "./qualification-overview";

const base: ProviderQualificationProgressInput = { profileExists: true, overallStatus: null, serviceCount: 0, documentCount: 0, capacityDeclared: false, questionnaire: null, partnerContractStatus: null, activeMissions: 0 };
const contractLink = 'href="/fr/sous-traitant/entreprise/contrat"';

describe("QualificationOverview contract order", () => {
  it("does not offer the partner contract before services, documents and capacity", () => {
    const html = renderToStaticMarkup(<QualificationOverview locale="fr" query="" progress={computeProviderQualificationProgress(base)} />);
    expect(html).toContain("Le contrat partenaire vous sera proposé une fois");
    expect(html).not.toContain(contractLink);
  });

  it("offers it once it is the next step, and keeps it for running missions", () => {
    const ready = computeProviderQualificationProgress({ ...base, serviceCount: 1, documentCount: 2, capacityDeclared: true });
    expect(ready.nextStep).toBe("contract");
    expect(renderToStaticMarkup(<QualificationOverview locale="fr" query="" progress={ready} />)).toContain(contractLink);
    const running = computeProviderQualificationProgress({ ...base, activeMissions: 1 });
    expect(renderToStaticMarkup(<QualificationOverview locale="ar" query="" progress={running} />)).toContain('href="/ar/sous-traitant/entreprise/contrat"');
  });
});

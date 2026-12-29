import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { computeProviderQualificationProgress, type ProviderQualificationProgressInput } from "@/modules/provider/data/qualification/progress";
import { QualificationOverview } from "./qualification-overview";

const base: ProviderQualificationProgressInput = { profileExists: true, overallStatus: null, serviceCount: 0, regionCount: 0, documentCount: 0, capacityDeclared: false, questionnaire: null, partnerContractStatus: null, activeMissions: 0 };
const contractLink = 'href="/fr/sous-traitant/entreprise/contrat"';

describe("QualificationOverview contract order", () => {
  it("does not offer the partner contract before services, documents and capacity", () => {
    const html = renderToStaticMarkup(<QualificationOverview locale="fr" query="" progress={computeProviderQualificationProgress(base)} />);
    expect(html).toContain("Le contrat partenaire vous sera proposé une fois");
    expect(html).not.toContain(contractLink);
  });

  it("offers it once it is the next step, and keeps it for running missions", () => {
    const ready = computeProviderQualificationProgress({ ...base, serviceCount: 1, regionCount: 1, documentCount: 2, capacityDeclared: true });
    expect(ready.nextStep).toBe("contract");
    expect(renderToStaticMarkup(<QualificationOverview locale="fr" query="" progress={ready} />)).toContain(contractLink);
    const running = computeProviderQualificationProgress({ ...base, activeMissions: 1 });
    expect(renderToStaticMarkup(<QualificationOverview locale="ar" query="" progress={running} />)).toContain('href="/ar/sous-traitant/entreprise/contrat"');
  });
});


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

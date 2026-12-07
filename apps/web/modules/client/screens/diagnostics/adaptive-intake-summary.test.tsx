import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdaptiveIntakeSummary } from "./adaptive-intake-summary";

describe("AdaptiveIntakeSummary", () => {
  it("names the saved needs as the client saw them and offers to prepare the request", () => {
    const html = renderToStaticMarkup(
      <AdaptiveIntakeSummary locale="fr" domain="finance" priorities={[{ service: "ACC-CLEANUP", level: "NET", urgent: true }]} result={{ related: [], to_verify: ["ACC-S3"], other_domains: [] }} />,
    );
    expect(html).toContain("Comptabilité, impôts et trésorerie");
    expect(html).toContain("Rattrapage et régularisation comptable");
    expect(html).toContain("Besoin net · À traiter rapidement");
    expect(html).toContain("À vérifier : 1");
    expect(html).toContain("/fr/besoin?source=diagnostic&amp;library=ACC&amp;serviceCode=ACC-CLEANUP");
  });

  it("shows the general check-up in Arabic without a request link when nothing was detected", () => {
    const html = renderToStaticMarkup(<AdaptiveIntakeSummary locale="ar" domain="general" priorities={[]} result={{ related: [], to_verify: [], other_domains: ["finance"] }} />);
    expect(html).toContain("التقييم العام");
    expect(html).toContain("لا يظهر أي احتياج واضح");
    expect(html).not.toContain("/ar/besoin");
  });

  it("ignores codes that are not catalogue services", () => {
    const html = renderToStaticMarkup(<AdaptiveIntakeSummary locale="fr" domain="digital" priorities={[{ service: "<script>", level: "NET", urgent: false }]} result={null} />);
    expect(html).not.toContain("script");
    expect(html).toContain("Aucun besoin net");
  });
});

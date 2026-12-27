import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { demoProviderSpaces } from "@/modules/provider/data/spaces/demo";
import { providerWorkbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { buildProviderNav } from "@/modules/provider/ui/provider-nav";
import { ConsultationsBoard, ProviderHomeBoard, QuotesBoard } from "@/modules/provider/screens/spaces/boards";

const mockupDir = join(process.cwd(), "..", "..", "docs", "design", "provider-dashboard-mockups");
const sousTraitantMockups = join(process.cwd(), "..", "..", "docs", "design", "sous-traitant-dashboard-mockups");
const appDir = join(process.cwd(), "app", "[locale]", "sous-traitant");
const providerUiDir = join(process.cwd(), "modules", "provider", "ui");

describe("provider dashboard mockups", () => {
  it("documente la navigation prestataire", () => {
    const nav = readFileSync(join(mockupDir, "NAVIGATION.md"), "utf8");
    expect(nav).toContain("/sous-traitant/qualification");
    expect(nav).toContain("/messagerie");
    expect(readFileSync(join(sousTraitantMockups, "00-accueil-sous-traitant.png")).byteLength).toBeGreaterThan(10_000);
  });

  it("unifie le chrome shell sur la maquette 00", () => {
    const c = providerCopy("fr");
    const shell = renderToStaticMarkup(
      <ProviderAppShell
        locale="fr"
        selectedQuery=""
        selectedOrganizationId={null}
        userEmail="atlas@example.com"
        active="home"
        title={c.homeTitle}
        lead={c.homeLead}
        kicker={c.kicker}
        actions={<Link href="/fr/sous-traitant/qualification">{c.completeProfile}</Link>}
      >
        <ProviderHomeBoard locale="fr" query="" actionItems={[]} />
      </ProviderAppShell>,
    );
    expect(shell).not.toContain(c.brandFooter);
    // The home page is named by its menu entry; its objective sentence replaces the old tagline.
    expect(shell).not.toContain("Votre activité, en toute clarté");
    expect(shell).toContain("Objectif :");
    expect(shell).not.toContain("provider-treat-now"); // nothing to do: the objective banner says so
    expect(shell).toContain("Mon travail");
    expect(shell).not.toContain("Votre parcours professionnel");
    expect(shell).not.toMatch(/exemple illustratif/i);
    const css = readFileSync(join(providerUiDir, "provider-experience.css"), "utf8");
    expect(css).toContain("provider-home-grid");
    expect(css).toContain("provider-mast-tip");
  });

  it("aligne buildProviderNav sur le menu à 7 entrées", () => {
    const nav = buildProviderNav("fr", "");
    expect(nav.map((item) => item.label)).toEqual(["Accueil", "Demandes & devis", "Missions", "Facturation", "Messages", "Mon entreprise", "Développer mon activité"]);
    expect(nav.find((item) => item.key === "growth")?.href).toContain("/sous-traitant/marketing");
    expect(nav.find((item) => item.key === "opportunities")?.href).toContain("/sous-traitant/consultations");
    expect(nav.find((item) => item.key === "missions")?.href).toContain("/sous-traitant/missions");
    expect(nav.find((item) => item.key === "company")?.href).toContain("/sous-traitant/qualification");
    expect(nav.find((item) => item.key === "messages")?.href).toContain("/sous-traitant/messages");
    expect(nav.some((item) => item.href.includes("/achats") || item.href.includes("/questionnaires"))).toBe(false);
  });

  it("ouvre les listes vers des pages de détail 09-15", () => {
    const demo = demoProviderSpaces("fr", "");
    expect(demo.consultRows[0]?.href).toContain("/sous-traitant/consultations");
    expect(demo.quotes[0]?.href).toContain("/sous-traitant/devis");
    expect(demo.missions[0]?.href).toContain("/sous-traitant/missions");
    const lists = renderToStaticMarkup(<ConsultationsBoard locale="fr" query="" />) + renderToStaticMarkup(<QuotesBoard locale="fr" query="" />);
    expect(lists).toContain("Aucune demande pour le moment.");
    expect(lists).toContain("Pas encore de devis.");
    expect(lists).not.toContain("client-table-wrap");
    expect(lists).not.toContain("/sous-traitant/consultations/cr1");
    expect(lists).not.toContain("/sous-traitant/devis/d1");
  });

  it("couvre les écrans imbriqués par des pages dédiées", () => {
    for (const relative of [
      "consultations/[consultationId]/page.tsx",
      "devis/nouveau/page.tsx",
      "devis/[quoteId]/page.tsx",
      "devis/[quoteId]/revision/page.tsx",
      "devis/[quoteId]/apercu/page.tsx",
      "missions/[missionId]/page.tsx",
      "facturation/[invoiceId]/page.tsx",
      "messages/page.tsx",
      "messages/[threadId]/page.tsx",
      "entreprise/page.tsx",
    ]) {
      expect(readFileSync(join(appDir, relative), "utf8")).toContain("nested-screens");
    }
    expect(Object.keys(providerWorkbenchCopy.ar)).toEqual(Object.keys(providerWorkbenchCopy.fr));
    expect(readFileSync(join(appDir, "qualification/certifications/page.tsx"), "utf8")).toContain("Certifications et références");
    expect(readFileSync(join(appDir, "entreprise/contrat/page.tsx"), "utf8")).toContain("Contrat partenaire");
    expect(readFileSync(join(appDir, "messages/page.tsx"), "utf8")).toContain("ProviderMessagesPage");
    expect(readFileSync(join(appDir, "litiges/page.tsx"), "utf8")).toContain("createServerDisputesRepository");
    expect(readFileSync(join(appDir, "achats/page.tsx"), "utf8")).toContain("providerLegacyRedirect");
    expect(readFileSync(join(appDir, "mode-client/page.tsx"), "utf8")).toContain("ProviderPurchasesBoard");
    expect(readFileSync(join(appDir, "facturation/pre-releve/page.tsx"), "utf8")).toContain("pre-releve");
    expect(readFileSync(join(appDir, "facturation/factures-matricia/page.tsx"), "utf8")).toContain("factures");
    expect(readFileSync(join(appDir, "facturation/echeancier/page.tsx"), "utf8")).toContain("echeancier");
    expect(readFileSync(join(appDir, "facturation/commissions/page.tsx"), "utf8")).toContain("commissions");
  });
});

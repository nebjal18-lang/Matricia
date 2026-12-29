import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Action réelle : le client ouvre la comparaison d'une demande dont l'appel d'offres est ouvert,
// lance la comparaison (instantané), puis retient l'offre complète avec un motif et une
// confirmation. Chaque combinaison langue × projet utilise sa propre chaîne de demande.
const state = process.env.E2E_CLIENT_STORAGE_STATE;
const chains = JSON.parse(process.env.E2E_OFFER_FLOW ?? "{}") as Record<string, { request: string; rfq: string; quote: string; organization: string }>;

for (const locale of ["fr", "ar"] as const) {
  test(`comparaison des offres ${locale} : comparer puis retenir`, async ({ browser }, testInfo) => {
    const chain = chains[`${locale}:${testInfo.project.name}`];
    expect(state && existsSync(state), "session client absente").toBeTruthy();
    expect(chain, "chaîne d'offre absente du fixture").toBeTruthy();
    test.setTimeout(240_000);
    const context = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
      storageState: state,
      locale: locale === "ar" ? "ar-MA" : "fr-MA",
      timezoneId: "Africa/Casablanca",
      viewport: testInfo.project.name.includes("mobile") ? { width: 360, height: 780 } : { width: 1280, height: 900 },
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      page.setDefaultNavigationTimeout(90_000);
      await page.goto(`/${locale}/client/demandes/${chain.request}/comparaison?rfq=${chain.rfq}&organizationId=${chain.organization}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);

      // 1. Comparer : crée l'instantané de comparaison, sans lequel aucune sélection n'est offerte.
      const compare = page.locator(".client-compare-refresh button[type=submit]");
      await expect(compare, `bouton de comparaison absent sur ${page.url()}`).toBeVisible();
      await compare.click();
      // Trois devis concurrents (prix, délais et garanties différents) : le client en retient un seul.
      await expect(page.locator("article.client-offer-col")).toHaveCount(3);
      const forms = page.locator("form.client-offer-select");
      await expect(forms).toHaveCount(3);
      const select = forms.nth(1);
      await expect(select, `sélection absente : ${(await page.locator("main").innerText()).slice(0, 600)}`).toBeVisible();

      // 2. Retenir : motif, confirmation, envoi.
      await select.locator("textarea[name=selectionReason]").fill(locale === "ar" ? "العرض الأنسب من حيث النطاق والمدة" : "Meilleure adéquation au périmètre et au délai");
      await select.locator("input[name=confirmSelection]").check();
      await select.locator("button[type=submit]").click();
      const outcome = page.locator("article.client-offer-col p.client-access-note[role=status]");
      await page.waitForLoadState("networkidle");
      await expect(outcome.first(), `aucun accusé de sélection : ${(await page.locator("article.client-offer-col").nth(1).innerText()).replace(/\s+/g, " ").slice(-420)}`).toBeVisible();
      await expect(page.locator("main [role=alert]"), "aucune erreur affichée dans la page").toHaveCount(0);

      // 3. La sélection est durable : après rechargement, la comparaison reste lisible, sans erreur, et la demande s'ouvre.
      await page.reload();
      await expect(page.locator("article.client-offer-col")).toHaveCount(3);
      await expect(page.locator("main [role=alert]")).toHaveCount(0);
      await page.goto(`/${locale}/client/demandes/${chain.request}?organizationId=${chain.organization}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
    } finally {
      await context.storageState({ path: state! });
      await context.close();
    }
  });
}

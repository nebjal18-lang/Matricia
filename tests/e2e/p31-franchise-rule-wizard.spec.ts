import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Action réelle : le franchisé crée une règle de diagnostic en 4 étapes (question
// déclencheuse, condition, résultat bilingue, vérification) puis voit la confirmation
// « règle créée en brouillon ». Aucun envoi à Matricia : la règle reste un brouillon.
const state = process.env.E2E_FRANCHISE_STORAGE_STATE;

for (const locale of ["fr", "ar"] as const) {
  test(`assistant de règle franchise ${locale} : création en brouillon`, async ({ browser }) => {
    test.skip(!state || !existsSync(state), "session franchise absente");
    test.setTimeout(240_000);
    const context = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
      storageState: state,
      locale: locale === "ar" ? "ar-MA" : "fr-MA",
      timezoneId: "Africa/Casablanca",
      viewport: { width: 1280, height: 900 },
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      page.setDefaultNavigationTimeout(90_000);
      await page.goto(`/${locale}/franchise/regles/nouvelle?organizationId=${process.env.E2E_ROLE_ORGANIZATION_ID}&franchiseId=${process.env.E2E_FRANCHISE_ID}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);

      const next = page.locator("button.franchise-tool-primary[type=submit]").first();

      // 1. Question déclencheuse : la bibliothèque du franchisé doit proposer au moins une question.
      const question = page.locator(".franchise-wizard-field select").first();
      const seen = await question.isVisible().catch(() => false);
      expect(seen, `page: ${page.url()} | ${((await page.locator("main").innerText()).replace(/\s+/g, " ")).slice(0, 700)}`).toBe(true);
      expect(await question.locator("option").count(), "aucune question dans la bibliothèque du franchisé").toBeGreaterThan(1);
      await question.selectOption({ index: 1 });
      await next.click();

      // 2. Condition.
      await page.locator("input[type=radio][value=yes]").check();
      await next.click();

      // 3. Résultat bilingue.
      await page.locator("input[type=radio][value=ANOMALY_WARNING]").check();
      const texts = page.locator(".franchise-wizard-field input:not([type=radio]), .franchise-wizard-field textarea");
      await expect(texts).toHaveCount(4);
      await texts.nth(0).fill("Effectifs déclarés incohérents");
      await texts.nth(1).fill("عدد الأجراء المصرح به غير متسق");
      await texts.nth(2).fill("Le nombre de salariés déclaré ne correspond pas aux bulletins fournis.");
      await texts.nth(3).fill("عدد الأجراء المصرح به لا يطابق كشوف الأجور المقدمة.");
      await next.click();

      // 4. Vérification puis création.
      await expect(page.locator(".franchise-dash-ok")).toBeVisible();
      await page.locator(".franchise-wizard-submit button[type=submit]").click();
      await expect(page.locator("section.franchise-wizard[aria-live=polite] h2")).toBeVisible();
      await expect(page.locator(".franchise-wizard-submit [role=alert]")).toHaveCount(0);
      // Le brouillon est refermé : l'assistant repart de zéro, sans message de reprise.
      await page.reload();
      await expect(page.locator("p.client-access-note[role=status]")).toHaveCount(0);
    } finally {
      await context.storageState({ path: state! }).catch(() => undefined);
      await context.close();
    }
  });
}

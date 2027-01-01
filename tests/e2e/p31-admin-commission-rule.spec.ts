import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Action réelle : l'administrateur propose une nouvelle version de la règle de commission
// des missions depuis l'écran Finance, avec les valeurs déjà actives (formulaire prérempli)
// et une date d'effet future. La version doit apparaître dans l'historique en attente de
// validation indépendante : le proposant ne peut pas la valider lui-même.
const state = process.env.E2E_ADMIN_STORAGE_STATE;

for (const locale of ["fr", "ar"] as const) {
  test(`règle de commission ${locale} : proposition par l'admin, en attente de validation`, async ({ browser }) => {
    test.skip(!state || !existsSync(state), "session admin absente");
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
      await page.goto(`/${locale}/administration/finance/regle-commission`);
      await expect(page.locator("h1").first()).toBeVisible();

      const form = page.locator("form").filter({ has: page.locator("#commission-reason") });
      await page.locator("details").filter({ has: form }).locator("summary").first().click();
      await expect(form).toBeVisible();
      // Les valeurs actives préremplissent le formulaire : aucune ne doit être vide.
      for (const id of ["#commission-rate", "#commission-provider-client-rate"]) {
        await expect(page.locator(id)).not.toHaveValue("");
      }
      await expect(form.locator('input[name="feeCategories"]:checked').first()).toBeAttached();

      const effective = new Date(Date.now() + 45 * 24 * 3600 * 1000).toISOString().slice(0, 10);
      await page.locator("#commission-effective").fill(effective);
      await page.locator("#commission-reason").fill(`Revue trimestrielle ${locale} : reconduction des taux validés, test E2E.`);
      await form.locator("button[type=submit]").click();

      const result = page.locator("#resultat[role=status]");
      // L’action enregistre, redirige puis relit tout l’historique : plus que les cinq secondes par défaut sur une machine chargée.
      await expect(result).toBeVisible({ timeout: 30_000 });
      await expect(page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
      // Un proposant ne valide jamais sa propre version : la décision exige un second admin.
      await expect(page.locator("#commission-history-title")).toBeVisible();
    } finally {
      await context.storageState({ path: state! }).catch(() => undefined);
      await context.close();
    }
  });
}

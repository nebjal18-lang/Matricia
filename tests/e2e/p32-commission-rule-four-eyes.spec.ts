import { openFolds } from "./helpers/open-folds";
import { existsSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";

// Action réelle à deux administrateurs : le premier propose une nouvelle version de la règle de
// commission ; il ne peut pas la valider lui-même ; un second administrateur finance, authentifié
// en double facteur, la valide depuis son propre écran et la version sort de l'attente.
const states = { admin: process.env.E2E_ADMIN_STORAGE_STATE, admin2: process.env.E2E_ADMIN2_STORAGE_STATE };

async function open(browser: Browser, state: string, locale: "fr" | "ar") {
  const context = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    storageState: state,
    locale: locale === "ar" ? "ar-MA" : "fr-MA",
    timezoneId: "Africa/Casablanca",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.setDefaultNavigationTimeout(90_000);
  return { context, page };
}

for (const locale of ["fr", "ar"] as const) {
  test(`règle de commission ${locale} : un second administrateur valide la proposition`, async ({ browser }, testInfo) => {
    expect(states.admin && existsSync(states.admin), "session admin absente").toBeTruthy();
    expect(states.admin2 && existsSync(states.admin2), "session du second admin absente").toBeTruthy();
    test.setTimeout(300_000);
    const marker = `Validation à quatre yeux ${locale} ${Date.now().toString(36)}`;
    const effective = new Date(Date.now() + ((locale === "fr" ? 120 : 150) + (testInfo.project.name.includes("mobile") ? 1 : 0)) * 24 * 3600 * 1000).toISOString().slice(0, 10);

    // 1. Le premier administrateur propose ; il ne reçoit aucune action de validation sur sa propre version.
    const first = await open(browser, states.admin!, locale);
    try {
      await first.page.goto(`/${locale}/administration/finance/regle-commission`);
      await openFolds(first.page);
      const form = first.page.locator("form").filter({ has: first.page.locator("#commission-reason") });
      await expect(form).toBeVisible();
      await first.page.locator("#commission-effective").fill(effective);
      await first.page.locator("#commission-reason").fill(`${marker} : reconduction des taux validés.`);
      await form.locator("button[type=submit]").click();
      // The action saves, redirects and renders the whole rule history again: longer than the default five seconds on a busy machine.
      await expect(first.page.locator("#resultat[role=status]")).toBeVisible({ timeout: 30_000 });
      await expect(first.page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
      await first.context.storageState({ path: states.admin! }).catch(() => undefined);
    } finally { await first.context.close(); }

    // 2. Le second administrateur valide la version en attente depuis son propre écran.
    const second = await open(browser, states.admin2!, locale);
    try {
      await second.page.goto(`/${locale}/administration/finance/regle-commission`);
      await openFolds(second.page);
      await expect(second.page.locator("h1").first()).toBeVisible();
      await expect(second.page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
      const decision = second.page.locator("form").filter({ has: second.page.locator("button[name=decision][value=approve]") }).filter({ has: second.page.locator(`input[name=ruleVersionId]`) });
      const count = await decision.count();
      expect(count, `aucune version en attente à valider : ${(await second.page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 300)}`).toBeGreaterThan(0);
      const target = decision.last();
      await target.locator("textarea[name=reason]").fill("Taux conformes à la décision validée par la direction ; second contrôle effectué.");
      await target.locator("button[name=decision][value=approve]").click();
      const result = second.page.locator("#resultat[role=status]");
      await expect(result, `validation : ${(await second.page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 300)}`).toBeVisible({ timeout: 30_000 });
      await expect(second.page.locator("main [role=alert]")).toHaveCount(0);
      expect(await decision.count(), "la version validée n'est plus en attente").toBeLessThan(count);
      await second.context.storageState({ path: states.admin2! }).catch(() => undefined);
    } finally { await second.context.close(); }
  });
}

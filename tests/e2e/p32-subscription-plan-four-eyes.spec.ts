import { openFolds } from "./helpers/open-folds";
import { existsSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";
import { turnPagesUntil } from "./helpers/paged-list";

// Action réelle à deux administrateurs : le premier propose une nouvelle version de l'offre
// d'abonnement (prix, crédits, date d'effet future) ; il ne peut pas la valider lui-même ; un second
// administrateur finance la valide depuis son écran et la proposition sort de l'attente.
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
  test(`abonnements ${locale} : proposition d'une offre puis validation par un second administrateur`, async ({ browser }, testInfo) => {
    expect(states.admin && existsSync(states.admin), "session admin absente").toBeTruthy();
    expect(states.admin2 && existsSync(states.admin2), "session du second admin absente").toBeTruthy();
    test.setTimeout(300_000);
    const marker = `Revue des offres ${locale} ${testInfo.project.name.includes("mobile") ? "m" : "d"} ${Date.now().toString(36)}`;
    // PREMIUM porte les abonnements de la recette visuelle : sa version ne peut pas être remplacée ; GOLD et PLATINUM le peuvent.
    // L'approbation n'est possible qu'à partir de la date d'effet : la proposition prend effet aujourd'hui,
    // avec les prix et crédits préremplis (ceux déjà publiés), donc sans changement pour les clients.
    const validFrom = new Date().toISOString().slice(0, 10);
    const planCode = ["GOLD", "PLATINUM", "GOLD", "PLATINUM"][(locale === "ar" ? 2 : 0) + (testInfo.project.name.includes("mobile") ? 0 : 1)];

    // 1. Le premier administrateur propose ; sa propre proposition ne propose aucune décision.
    const first = await open(browser, states.admin!, locale);
    try {
      await first.page.goto(`/${locale}/administration/finance/abonnements`);
      await openFolds(first.page);
      await expect(first.page.locator("h1").first()).toBeVisible();
      const form = first.page.locator("details#proposer form");
      await expect(form, `formulaire de proposition absent : ${(await first.page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300)}`).toBeVisible();
      await form.locator("select[name=planCode]").selectOption(planCode);
      await form.locator("input[name=validFrom]").fill(validFrom);
      await form.locator("textarea[name=reason]").fill(`${marker} : reconduction des prix et crédits publiés.`);
      await form.locator("button[type=submit]").click();
      const proposal = first.page.locator("li").filter({ hasText: marker });
      await expect(async () => {
        await turnPagesUntil(first.page, proposal);
        await expect(proposal, "la proposition apparaît dans la liste").toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      await expect(proposal.locator("button[name=decision]"), "le proposant ne valide pas sa propre offre").toHaveCount(0);
      await first.context.storageState({ path: states.admin! }).catch(() => undefined);
    } finally { await first.context.close(); }

    // 2. Le second administrateur valide la proposition en attente.
    const second = await open(browser, states.admin2!, locale);
    try {
      await second.page.goto(`/${locale}/administration/finance/abonnements`);
      await openFolds(second.page);
      const target = second.page.locator("li").filter({ hasText: marker });
      await expect(async () => {
        await turnPagesUntil(second.page, target);
        await expect(target, "la proposition du premier administrateur est visible pour le second").toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      await target.locator("textarea[name=reason]").fill("Prix et crédits conformes à l'offre publiée ; second contrôle effectué.");
      await target.locator("input[name=confirmed]").check();
      await target.locator("button[name=decision][value=approve]").click();
      await second.page.waitForLoadState("networkidle");
      const after = (await target.innerText({ timeout: 3_000 }).catch(() => "")).replace(/\s+/g, " ").slice(-350);
      await expect(target.locator("button[name=decision]"), `la décision est enregistrée : ${after}`).toHaveCount(0);
      await expect(second.page.locator("main [role=alert]")).toHaveCount(0);
      await second.context.storageState({ path: states.admin2! }).catch(() => undefined);
    } finally { await second.context.close(); }
  });
}

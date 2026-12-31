import { openFolds } from "./helpers/open-folds";
import { existsSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Action réelle à trois acteurs : le franchisé propose une question d'évaluation du besoin pour son territoire,
// un administrateur Matricia (différent du proposant, double facteur) la met en ligne, puis le client que ce
// franchisé a amené la reçoit en premier dans son prédiagnostic.
const states = { franchise: process.env.E2E_FRANCHISE_STORAGE_STATE, admin: process.env.E2E_ADMIN_STORAGE_STATE, client: process.env.E2E_CLIENT_STORAGE_STATE };
const organizationId = process.env.E2E_ROLE_ORGANIZATION_ID;
const franchiseId = process.env.E2E_FRANCHISE_ID;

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

const continueLabel = { fr: "Continuer", ar: "متابعة" } as const;

/** Chooses a situation and waits for the next screen decided by the server. */
async function answer(page: Page, locale: "fr" | "ar", choice: string) {
  const step = await page.locator("[data-step]").getAttribute("data-step");
  await page.locator(`[data-choice="${choice}"]`).click();
  await page.getByRole("button", { name: continueLabel[locale], exact: true }).click();
  await expect(page.locator("[data-step]")).not.toHaveAttribute("data-step", step ?? "");
}

for (const locale of ["fr", "ar"] as const) {
  test(`questions de besoin du franchisé ${locale} : proposition, validation par Matricia, question posée au client`, async ({ browser }) => {
    expect(states.franchise && existsSync(states.franchise), "session franchisé absente").toBeTruthy();
    expect(states.admin && existsSync(states.admin), "session admin absente").toBeTruthy();
    expect(states.client && existsSync(states.client), "session client absente").toBeTruthy();
    expect(organizationId && franchiseId, "contexte franchise absent").toBeTruthy();
    test.setTimeout(420_000);
    const marker = `Territoire ${locale} ${Date.now().toString(36)}`;
    const questionFr = `${marker} : vos clients règlent-ils vos factures en retard ?`;
    const questionAr = `${marker} : هل يتأخر عملاؤك في تسديد فواتيرك؟`;

    // 1. Le franchisé propose une question avec deux situations, chacune liée à un service de sa bibliothèque.
    const franchise = await open(browser, states.franchise!, locale);
    try {
      await franchise.page.goto(`/${locale}/franchise/besoin?organizationId=${organizationId}&franchiseId=${franchiseId}`);
      await openFolds(franchise.page);
      const form = franchise.page.getByTestId("need-question-form").locator("form");
      await expect(form).toBeVisible();
      await form.locator("select[name=domain]").selectOption("finance");
      await form.locator("input[name=questionFr]").fill(questionFr);
      await form.locator("input[name=questionAr]").fill(questionAr);
      const services = form.locator("select[name=situationService1] option");
      expect(await services.count(), "la bibliothèque du franchisé doit offrir au moins deux services publiés").toBeGreaterThanOrEqual(3);
      await form.locator("input[name=situationFr1]").fill("Mes clients paient en retard");
      await form.locator("input[name=situationAr1]").fill("عملائي يتأخرون في الدفع");
      await form.locator("select[name=situationService1]").selectOption({ index: 1 });
      await form.locator("input[name=situationFr2]").fill("Ma comptabilité n'est pas à jour");
      await form.locator("input[name=situationAr2]").fill("محاسبتي غير محينة");
      await form.locator("select[name=situationService2]").selectOption({ index: 2 });
      await form.locator("textarea[name=reason]").fill("Retards de paiement observés chez les entreprises de mon territoire.");
      await form.getByRole("button").last().click();
      await expect(form.locator("[role=status]")).toBeVisible();
      await expect(form.locator("[role=alert]")).toHaveCount(0);
      const pending = franchise.page.locator("li[data-status=PENDING]").filter({ hasText: marker });
      await expect(pending).toHaveCount(1);
      // Une proposition en attente n'est pas encore posée aux clients et ne peut pas être retirée.
      await expect(pending.getByTestId("need-question-retire")).toHaveCount(0);
    } finally {
      await franchise.context.close();
    }

    // 2. Un administrateur Matricia, différent du proposant, la met en ligne.
    const admin = await open(browser, states.admin!, locale);
    try {
      await admin.page.goto(`/${locale}/administration/catalogue/prediagnostic`);
      await openFolds(admin.page);
      const row = admin.page.getByTestId("need-question-decide-row").filter({ hasText: marker });
      await expect(row).toHaveCount(1);
      await row.locator("textarea[name=reason]").fill("Question utile et fidèle au territoire du franchisé.");
      await row.locator("button[name=decision][value=APPROVED]").click();
      await expect(row.locator("[role=status]")).toBeVisible();
      await expect(row.locator("[role=alert]")).toHaveCount(0);
    } finally {
      await admin.context.close();
    }

    // 3. Le franchisé la voit en ligne et peut proposer son retrait.
    const again = await open(browser, states.franchise!, locale);
    try {
      await again.page.goto(`/${locale}/franchise/besoin?organizationId=${organizationId}&franchiseId=${franchiseId}`);
      await openFolds(again.page);
      const online = again.page.locator("li[data-status=APPROVED]").filter({ hasText: marker });
      await expect(online).toHaveCount(1);
      await expect(online.getByTestId("need-question-retire")).toHaveCount(1);
    } finally {
      await again.context.close();
    }

    // 4. Le client amené par ce franchisé reçoit la question en premier, avec ses situations ; le choix mène à la suite des questions communes.
    const client = await open(browser, states.client!, locale);
    try {
      await client.page.goto(`/${locale}/diagnostic`);
      await client.page.evaluate(() => window.localStorage.clear());
      await client.page.reload();
      await expect(client.page.locator("[data-step='domain']")).toBeVisible();
      await answer(client.page, locale, "finance");
      await answer(client.page, locale, "COMM");
      await answer(client.page, locale, "TPE");
      await expect(client.page.locator("[data-step]")).toHaveAttribute("data-step", /^F[A-P]{5}-S1$/u);
      await expect(client.page.locator("main")).toContainText(marker);
      await expect(client.page.locator("[data-choice='a']")).toBeVisible();
      await expect(client.page.locator("[data-choice='b']")).toBeVisible();
      await expect(client.page.locator("[data-choice='NONE']")).toBeVisible();
      await answer(client.page, locale, "a");
      await expect(client.page.locator("[data-step]:not([data-step^='F'])")).toBeVisible();
    } finally {
      await client.context.close();
    }

    // 5. Le franchisé propose le retrait de la question ; Matricia l'approuve ; elle n'est plus posée au client.
    const retire = await open(browser, states.franchise!, locale);
    try {
      await retire.page.goto(`/${locale}/franchise/besoin?organizationId=${organizationId}&franchiseId=${franchiseId}`);
      await openFolds(retire.page);
      const form = retire.page.locator("li[data-status=APPROVED]").filter({ hasText: marker }).getByTestId("need-question-retire");
      await form.locator("textarea[name=reason]").fill("Question remplacée par une autre formulation pour ce territoire.");
      await form.getByRole("button").click();
      // La liste se rafraîchit : le retrait apparaît comme une nouvelle version en attente.
      await expect(retire.page.locator("li[data-status=PENDING]").filter({ hasText: marker })).toHaveCount(1);
    } finally {
      await retire.context.close();
    }
    const admin2 = await open(browser, states.admin!, locale);
    try {
      await admin2.page.goto(`/${locale}/administration/catalogue/prediagnostic`);
      await openFolds(admin2.page);
      const row = admin2.page.getByTestId("need-question-decide-row").filter({ hasText: marker });
      await expect(row).toHaveCount(1);
      await row.locator("textarea[name=reason]").fill("Retrait accepté : la question n'est plus utile.");
      await row.locator("button[name=decision][value=APPROVED]").click();
      await expect(row.locator("[role=status]")).toBeVisible();
    } finally {
      await admin2.context.close();
    }
    const last = await open(browser, states.franchise!, locale);
    try {
      await last.page.goto(`/${locale}/franchise/besoin?organizationId=${organizationId}&franchiseId=${franchiseId}`);
      await openFolds(last.page);
      await expect(last.page.locator("li[data-status=RETIRED]").filter({ hasText: marker })).toHaveCount(1);
    } finally {
      await last.context.close();
    }
    const after = await open(browser, states.client!, locale);
    try {
      await after.page.goto(`/${locale}/diagnostic`);
      await after.page.evaluate(() => window.localStorage.clear());
      await after.page.reload();
      await expect(after.page.locator("[data-step='domain']")).toBeVisible();
      await answer(after.page, locale, "finance");
      await answer(after.page, locale, "COMM");
      await answer(after.page, locale, "TPE");
      await expect(after.page.locator("[data-step]")).not.toHaveAttribute("data-step", /^F[A-P]{5}-S1$/u);
      await expect(after.page.locator("main")).not.toContainText(marker);
    } finally {
      await after.context.close();
    }
  });
}

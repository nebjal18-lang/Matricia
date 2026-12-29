import { existsSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";

// Action réelle, trois acteurs : le client déclare avoir payé directement le sous-traitant, le sous-traitant
// confirme la réception, puis la finance répartit la commission V2 de ce paiement confirmé.
// Aucun paiement n'est simulé : Matricia ne détient jamais le capital, elle trace des déclarations.
const states = {
  client: process.env.E2E_CLIENT_STORAGE_STATE,
  provider: process.env.E2E_PROVIDER_STORAGE_STATE,
  admin: process.env.E2E_ADMIN_STORAGE_STATE,
};
const workflows = JSON.parse(process.env.E2E_P25_WORKFLOWS ?? "[]") as Array<{ missionId: string }>;

async function open(browser: Browser, state: string, locale: "fr" | "ar", mobile: boolean) {
  const context = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    storageState: state,
    locale: locale === "ar" ? "ar-MA" : "fr-MA",
    timezoneId: "Africa/Casablanca",
    viewport: mobile ? { width: 360, height: 780 } : { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.setDefaultNavigationTimeout(90_000);
  return { context, page };
}

for (const locale of ["fr", "ar"] as const) {
  test(`paiement direct ${locale} : le client déclare, le sous-traitant confirme, la finance répartit`, async ({ browser }, testInfo) => {
    expect(states.client && existsSync(states.client), "session client absente").toBeTruthy();
    expect(states.provider && existsSync(states.provider), "session sous-traitant absente").toBeTruthy();
    expect(states.admin && existsSync(states.admin), "session admin absente").toBeTruthy();
    expect(workflows[0]?.missionId, "mission du fixture absente").toBeTruthy();
    test.setTimeout(300_000);
    const mobile = testInfo.project.name.includes("mobile");
    const reference = `E2E-PAY-${locale}-${mobile ? "m" : "d"}-${Date.now().toString(36)}`;
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    // 1. Le client déclare son paiement depuis la page de la mission.
    const client = await open(browser, states.client!, locale, mobile);
    try {
      await client.page.goto(`/${locale}/client/missions/${workflows[0]!.missionId}`);
      await client.page.locator("details.client-ops > summary").first().click();
      const declare = client.page.locator("[data-testid=direct-payment-declare]");
      await expect(declare, `formulaire de déclaration absent sur ${client.page.url()}`).toBeVisible();
      const form = declare.locator("form");
      await form.locator("input[name=amount]").fill("100,00");
      await form.locator("input[name=paidAt]").fill(yesterday);
      await form.locator("select[name=method]").selectOption("BANK_TRANSFER");
      await form.locator("input[name=reference]").fill(reference);
      await form.locator("button[type=submit]").click();
      await expect(form.locator("[role=status]"), `déclaration : ${(await form.innerText()).slice(-300)}`).toBeVisible();
      await expect(form.locator("[role=alert]")).toHaveCount(0);
      await expect(declare.locator("li").filter({ hasText: reference }), "le paiement apparaît dans l'historique en attente").toBeVisible();
      await client.context.storageState({ path: states.client! });
    } finally { await client.context.close(); }

    // 2. Le sous-traitant confirme la réception (jamais le déclarant : contrôlé en base).
    const provider = await open(browser, states.provider!, locale, mobile);
    try {
      await provider.page.goto(`/${locale}/sous-traitant/facturation?organizationId=${process.env.E2E_ROLE_ORGANIZATION_ID}`);
      await provider.page.locator("details#facturation-operation > summary").click();
      const row = provider.page.locator("[data-testid=direct-payment-decide-row]").filter({ hasText: reference });
      await expect(row, `paiement à confirmer absent : ${(await provider.page.locator("[data-testid=direct-payment-decide]").innerText()).slice(0, 300)}`).toBeVisible();
      await row.locator("textarea[name=reason]").fill("Virement reçu et visible sur le relevé bancaire du jour.");
      await row.locator("button[name=decision][value=confirm]").click();
      await expect(row.locator("[role=status]").first(), `confirmation : ${(await row.innerText()).slice(-300)}`).toBeVisible();
      await expect(row.locator("[role=alert]")).toHaveCount(0);
      await provider.context.storageState({ path: states.provider! });
    } finally { await provider.context.close(); }

    // 3. La finance répartit la commission du paiement confirmé, une seule fois.
    const admin = await open(browser, states.admin!, locale, mobile);
    try {
      await admin.page.goto(`/${locale}/administration/finance/regle-commission`);
      const allocation = admin.page.locator("[data-testid=direct-payment-allocate-row]").filter({ hasText: reference });
      // While the page streams, the loading frame and the page both hold a <main>: read it only once settled.
      await expect(allocation, "paiement à répartir absent").toBeVisible();
      await expect(admin.page.locator("main"), "une seule zone principale une fois la page chargée").toHaveCount(1);
      // The proposed price without VAT comes from the signed quote: it is kept as is.
      await expect(allocation.locator("input[name=price]")).toHaveValue(/^\d+\.\d{2}$/u);
      await allocation.locator("button[type=submit]").click();
      await expect(allocation.locator("[role=status]"), `répartition : ${(await allocation.innerText()).slice(-300)}`).toBeVisible();
      await expect(allocation.locator("[role=alert]")).toHaveCount(0);
      await admin.page.reload();
      await expect(admin.page.locator("[data-testid=direct-payment-allocate-row]").filter({ hasText: reference }), "le paiement réparti quitte la file").toHaveCount(0);
      await admin.context.storageState({ path: states.admin! });
    } finally { await admin.context.close(); }
  });
}

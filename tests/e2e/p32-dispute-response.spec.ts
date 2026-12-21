import { existsSync } from "node:fs";
import { expect, test, type Browser } from "@playwright/test";

// Action réelle : un litige est ouvert sur une mission (retard de livraison). Le sous-traitant répond
// depuis son espace avec une réponse motivée et une déclaration de preuve ; le client retrouve ensuite
// cette réponse dans son propre dossier. Chaque langue × projet utilise son propre litige.
const states = { client: process.env.E2E_CLIENT_STORAGE_STATE, provider: process.env.E2E_PROVIDER_STORAGE_STATE };
const flows = JSON.parse(process.env.E2E_OFFER_FLOW ?? "{}") as Record<string, { dispute: string; organization: string }>;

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
  test(`litige ${locale} : le sous-traitant répond, le client voit la réponse`, async ({ browser }, testInfo) => {
    const flow = flows[`${locale}:${testInfo.project.name}`];
    expect(states.client && existsSync(states.client), "session client absente").toBeTruthy();
    expect(states.provider && existsSync(states.provider), "session sous-traitant absente").toBeTruthy();
    expect(flow?.dispute, "litige du fixture absent").toBeTruthy();
    test.setTimeout(240_000);
    const mobile = testInfo.project.name.includes("mobile");
    const reasonText = `Le retard vient d’une pièce client non fournie (${locale}-${mobile ? "m" : "d"}).`;

    // 1. Le sous-traitant ouvre le dossier et répond en contestant, avec sa déclaration de preuve.
    const provider = await open(browser, states.provider!, locale, mobile);
    try {
      await provider.page.goto(`/${locale}/sous-traitant/litiges/${flow.dispute}?organizationId=${process.env.E2E_ROLE_ORGANIZATION_ID}`);
      await expect(provider.page.locator("h1").first()).toBeVisible();
      const form = provider.page.locator("form").filter({ has: provider.page.locator("select[name=responseType]") });
      await expect(form, `formulaire de réponse absent : ${(await provider.page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 700)}`).toBeVisible();
      await form.locator("select[name=responseType]").selectOption("CONTEST");
      await form.locator("textarea[name=reason]").fill(reasonText);
      await form.locator("textarea[name=evidenceStatement]").fill("Échange de messages du dossier : la pièce demandée au client n’est pas arrivée avant l’échéance.");
      await form.getByRole("button").last().click();
      await provider.page.waitForLoadState("networkidle");
      await expect(form.locator("[role=alert]"), "la réponse ne doit pas être refusée").toHaveCount(0);
      await provider.page.reload();
      await expect(provider.page.locator("form").filter({ has: provider.page.locator("select[name=responseType]") }), "la réponse n'est plus proposée une fois enregistrée").toHaveCount(0);
      await provider.context.storageState({ path: states.provider! });
    } finally { await provider.context.close(); }

    // 2. Le client retrouve la réponse du sous-traitant dans son dossier.
    const client = await open(browser, states.client!, locale, mobile);
    try {
      await client.page.goto(`/${locale}/client/litiges/${flow.dispute}?organizationId=${flow.organization}`);
      await expect(client.page.locator("h1").first()).toBeVisible();
      await expect(client.page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
      await expect(client.page.locator("main"), "la réponse du sous-traitant est visible côté client").toContainText(reasonText);
      await client.context.storageState({ path: states.client! });
    } finally { await client.context.close(); }
  });
}

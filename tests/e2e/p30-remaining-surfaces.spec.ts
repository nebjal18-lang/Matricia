import { existsSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { workspaceUrl } from "./helpers/workspace-url";
import { settleVisualState } from "./helpers/settled-visual-state";

type Locale = "fr" | "ar";
type Actor = { env: string; label: string; routes: string[] };

// Pages that no other spec opens by name. The generic route matrices only render them;
// this spec checks the same contract the dedicated surface specs apply (p26): the page
// renders without a workspace failure, is localised, fits the viewport, is keyboard
// reachable, has no WCAG 2.1 AA violation and every visible form control has a name.
const actors: Actor[] = [
  {
    env: "E2E_ADMIN_STORAGE_STATE",
    label: "Admin",
    routes: [
      "administration/achats-groupes", "administration/acteurs", "administration/audit",
      "administration/avantages/regles", "administration/avantages/remboursements",
      "administration/catalogue/publications", "administration/catalogue/questionnaires/revues",
      "administration/catalogue/revues", "administration/catalogue/validation",
      "administration/classification-fiscale", "administration/confidentialite",
      "administration/confidentialite/effacement", "administration/confidentialite/inventaire",
      "administration/confidentialite/remise", "administration/confidentialite/restrictions",
      "administration/entreprises/nouvelle", "administration/facturation-clients",
      "administration/finance/abonnements", "administration/finance/avoirs",
      "administration/finance/credits", "administration/finance/offres",
      "administration/finance/regle-commission", "administration/fusion-organisations",
      "administration/gouvernance-franchise/livres", "administration/politiques-contrats",
      "administration/revues-capacites", "administration/signatures",
      "administration/utilisateurs/acces", "administration/utilisateurs/inviter",
    ],
  },
  {
    env: "E2E_CLIENT_STORAGE_STATE",
    label: "Client",
    routes: [
      "client/avantages/execution", "client/avantages/remboursements",
      "client/diagnostics/besoin", "client/litiges/nouveau",
    ],
  },
  {
    env: "E2E_FRANCHISE_STORAGE_STATE",
    label: "Franchise",
    routes: ["franchise/clients/inviter", "franchise/questionnaires/nouveau", "franchise/regles/nouvelle"],
  },
  {
    env: "E2E_PROVIDER_STORAGE_STATE",
    label: "Provider",
    routes: [
      "sous-traitant/entreprise/contrat", "sous-traitant/facturation/commissions",
      "sous-traitant/facturation/factures-matricia", "sous-traitant/inviter-client",
      "sous-traitant/litiges/nouveau", "sous-traitant/qualification/certifications",
    ],
  },
];

async function openAuthenticated(browser: Browser, storageState: string, locale: Locale, mobile: boolean) {
  const context = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    storageState,
    locale: locale === "ar" ? "ar-MA" : "fr-MA",
    timezoneId: "Africa/Casablanca",
    reducedMotion: "reduce",
    viewport: mobile ? { width: 360, height: 800 } : { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(60_000);
  return { context, page };
}

async function unnamedControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const visible = (element: Element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    };
    const named = (element: Element) => {
      if (element.getAttribute("aria-label")?.trim()) return true;
      const labelledBy = element.getAttribute("aria-labelledby");
      if (labelledBy && labelledBy.split(/\s+/).some((id) => document.getElementById(id)?.textContent?.trim())) return true;
      const id = element.getAttribute("id");
      if (id && [...document.querySelectorAll("label")].some((label) => label.htmlFor === id && label.textContent?.trim())) return true;
      if (element.closest("label")?.textContent?.trim()) return true;
      return Boolean(element.getAttribute("title")?.trim());
    };
    return [...document.querySelectorAll("main input:not([type=hidden]):not([type=submit]):not([type=button]), main select, main textarea")]
      .filter((element) => visible(element) && !named(element))
      .map((element) => `${element.tagName.toLowerCase()}[name=${element.getAttribute("name") ?? ""}]`);
  });
}

async function assertSurface(page: Page, locale: Locale, route: string, isolated: boolean) {
  const url = workspaceUrl(locale, route);
  const response = await page.goto(url);
  expect(response?.status(), `${route} HTTP status`).toBeLessThan(400);
  expect(new URL(page.url()).pathname, `redirected from ${route}`).toContain(`/${locale}/${route}`);
  await expect(page.locator("[data-workspace-failure], [data-error-reason]")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
  const heading = page.getByRole("heading", { level: 1 }).first();
  await expect(heading).toBeVisible();
  expect((await heading.innerText()).trim().length, `${route} heading text`).toBeGreaterThan(2);
  await page.evaluate(() => document.querySelectorAll("details:not([open])").forEach((details) => details.setAttribute("open", "")));
  const foreignOrganization = process.env.E2E_FOREIGN_ORGANIZATION_NAME;
  if (foreignOrganization && isolated) await expect(page.locator("body")).not.toContainText(foreignOrganization);
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(dimensions.content, `${route} horizontal overflow`).toBeLessThanOrEqual(dimensions.viewport);
  // A client re-render can replace the focused node: retry the keyboard check until the page is stable.
  await expect(async () => {
    await page.getByRole("link").first().focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus"), `${route} keyboard focus`).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  expect(await unnamedControls(page), `${route} form controls without accessible name`).toEqual([]);
  await settleVisualState(page);
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const violations = audit.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target, any }) => [target[0], any[0]?.data?.fgColor, any[0]?.data?.bgColor, any[0]?.data?.contrastRatio]) }));
  expect(violations, JSON.stringify({ route, violations })).toEqual([]);
}

async function submitEveryFormEmpty(page: Page, locale: Locale, route: string) {
  const failures: string[] = [];
  page.on("response", (response) => { if (response.status() >= 500) failures.push(`${response.status()} ${new URL(response.url()).pathname}`); });
  const url = workspaceUrl(locale, route);
  await page.goto(url);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  // A list renders one identical form per record: submitting a few of each shape covers the same code,
  // and records left behind by earlier local runs no longer stretch the test without end.
  const shapes = await page.locator("main form:has(button[type=submit]:not([disabled]))").evaluateAll((forms) => forms.map((form) =>
    Array.from(form.querySelectorAll("input, select, textarea, button"))
      .filter((field) => !(field.getAttribute("name") ?? "").startsWith("$ACTION"))
      .map((field) => `${field.tagName}:${field.getAttribute("name") ?? ""}:${field.getAttribute("value") && field.tagName === "BUTTON" ? field.getAttribute("value") : ""}:${field.tagName === "BUTTON" ? field.textContent?.trim() ?? "" : ""}`)
      .join("|")));
  const count = shapes.length;
  const picked = shapes.flatMap((shape, index) => shapes.slice(0, index).filter((other) => other === shape).length < 3 ? [index] : []);
  for (const index of picked) {
    try {
    await page.goto(url);
    // Hydration can disable a submit button right after load: wait for the page to settle before picking a form.
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const form = page.locator("main form:has(button[type=submit]:not([disabled]))").nth(index);
    // A form that no longer renders on reload (data-dependent) has nothing to submit.
    if ((await page.locator("main form:has(button[type=submit]:not([disabled]))").count()) <= index) continue;
    // A destructive or confirm-gated control never fires without its own explicit confirmation field.
    if (await form.locator("[data-destructive], [name=confirm]").count()) continue;
    // The sign-out control is a form too: submitting it ends the session on purpose.
    const formText = await form.textContent({ timeout: 3_000 }).catch(() => null);
    // A form that stopped being submittable after hydration (disabled control) is not an empty-submit target.
    if (formText === null) continue;
    if (/d[ée]connexion|se d[ée]connecter|تسجيل الخروج/i.test(formText)) continue;
    await form.locator("button[type=submit]:not([disabled])").first().evaluate((button) => (button as HTMLButtonElement).click());
    await page.waitForLoadState("networkidle").catch(() => undefined);
    expect(new URL(page.url()).pathname, `${route} form #${index} ended the session`).not.toContain("/connexion");
    await expect(page.locator("[data-workspace-failure]"), `${route} form #${index} crashed the workspace`).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 }).first(), `${route} form #${index} lost the page`).toBeVisible();
    } catch (error) {
      throw new Error(`${route} form #${index}/${count}: ${(error as Error).message.split("\n")[0]}`);
    }
  }
  expect(failures, `${route} server errors after empty submit: ${failures.join(", ")}`).toEqual([]);
}

for (const locale of ["fr", "ar"] as const) {
  for (const actor of actors) {
    test(`${locale.toUpperCase()} ${actor.label} remaining surfaces are complete, isolated and accessible`, async ({ browser }, testInfo) => {
      test.setTimeout(60_000 * actor.routes.length + 120_000);
      const state = process.env[actor.env];
      test.skip(!state || !existsSync(state), `${actor.env} must reference a generated authenticated state`);
      const { context, page } = await openAuthenticated(browser, state!, locale, testInfo.project.name.includes("mobile"));
      try {
        for (const route of actor.routes) await test.step(route, () => assertSurface(page, locale, route, actor.label !== "Admin"));
      } finally {
        // Refresh-token rotation invalidates the stored token once used: keep the rotated session for later tests.
        await context.storageState({ path: state! }).catch(() => undefined);
        await context.close();
      }
    });
  }

  for (const actor of actors) {
    test(`${locale.toUpperCase()} ${actor.label} empty form submissions are rejected without a crash`, async ({ browser }, testInfo) => {
      test.setTimeout(90_000 * actor.routes.length + 120_000);
      const state = process.env[actor.env];
      test.skip(!state || !existsSync(state), `${actor.env} must reference a generated authenticated state`);
      const { context, page } = await openAuthenticated(browser, state!, locale, testInfo.project.name.includes("mobile"));
      try {
        for (const route of actor.routes) await test.step(route, () => submitEveryFormEmpty(page, locale, route));
      } finally {
        // Refresh-token rotation invalidates the stored token once used: keep the rotated session for later tests.
        await context.storageState({ path: state! }).catch(() => undefined);
        await context.close();
      }
    });
  }

  test(`${locale.toUpperCase()} Public terms page is reachable without a session and accessible`, async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
      locale: locale === "ar" ? "ar-MA" : "fr-MA",
    });
    const page = await context.newPage();
    try {
      const response = await page.goto(`/${locale}/conditions`);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
      const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(audit.violations.map(({ id }) => id)).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

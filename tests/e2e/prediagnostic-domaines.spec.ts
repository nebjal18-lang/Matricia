import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const domains = [
  { id: "digital", alarming: { risks: "NO", incidents: "YES" }, library: "IT" },
  { id: "customers", alarming: { tools: "NO" }, library: "COM" },
  { id: "finance", alarming: { owner: "NO" }, library: "ACC" },
  { id: "legal_risk", alarming: { risks: "NO" }, library: "INS" },
  { id: "team", alarming: { incidents: "YES" }, library: "HR" },
  { id: "operations", alarming: { owner: "NO" }, library: "LOG" },
  { id: "quality", alarming: { kpi: "NO" }, library: "QHSE" },
] as const;

const healthy: Record<string, string> = { owner: "YES", kpi: "YES", risks: "YES", tools: "YES", incidents: "NO", documentation: "YES", skills: "YES" };
const continueLabel = { fr: "Continuer", ar: "متابعة" } as const;

async function resetDiagnostic(page: Page, locale: "fr" | "ar") {
  await page.goto(`/${locale}/diagnostic`);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
}

async function answer(page: Page, locale: "fr" | "ar", choice: string) {
  await page.locator(`[data-choice="${choice}"]`).click();
  await page.getByRole("button", { name: continueLabel[locale] }).click();
}

async function expectAccessible(page: Page) {
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

for (const locale of ["fr", "ar"] as const) {
  for (const domain of domains) {
    test(`prédiagnostic ${locale} ${domain.id} : branche catalogue, priorités et passage vers /besoin`, async ({ page }) => {
      await resetDiagnostic(page, locale);
      await expect(page.locator("main")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await answer(page, locale, domain.id);
      await answer(page, locale, "commerce");
      await answer(page, locale, "small");
      const asked: string[] = [];
      for (let guard = 0; guard < 8; guard += 1) {
        if (await page.locator("[data-step]").count() === 0) break;
        const step = (await page.locator("[data-step]").getAttribute("data-step"))!;
        asked.push(step);
        const value = (domain.alarming as Record<string, string>)[step] ?? healthy[step]!;
        await answer(page, locale, value);
      }
      expect(asked.slice(0, 5)).toEqual(["owner", "kpi", "risks", "tools", "incidents"]);
      expect(asked.length).toBeLessThanOrEqual(7);
      await expect(page.locator("[data-question='domain']")).toBeVisible();
      await page.locator("main").getByRole("button").last().click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/diagnostic/resultat`));
      await expect(page.locator("[data-priority]").first()).toBeVisible();
      await expect(page.getByText("/100")).toHaveCount(0);
      const handoff = page.locator("[data-handoff-library]:visible");
      await expect(handoff).toHaveAttribute("data-handoff-library", domain.library);
      await expectAccessible(page);
      await page.locator("[data-domain-save]:visible").click();
      await expect(page.locator(`main a[href*="/${locale}/connexion"]`).first()).toBeVisible();
      await page.locator("main").getByRole("button").last().click();
      await expect(handoff).toBeVisible();
      await handoff.click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/besoin\\?source=diagnostic&library=${domain.library}&q=`));
      await expect(page.locator("textarea").first()).not.toHaveValue("");
    });
  }

  test(`prédiagnostic ${locale} bilan général : tronc transversal conservé`, async ({ page }) => {
    await resetDiagnostic(page, locale);
    await answer(page, locale, "general");
    for (const choice of ["commerce", "small", "save_time", "no", "manual", "no", "partial"]) await answer(page, locale, choice);
    await page.locator("textarea").fill(locale === "fr" ? "Organiser le suivi des actions." : "تنظيم متابعة الإجراءات.");
    await page.getByRole("button", { name: continueLabel[locale] }).click();
    await page.locator("main").getByRole("button").last().click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/diagnostic/resultat`), { timeout: 10_000 });
    await expect(page.locator("main h1")).toBeVisible();
    await expectAccessible(page);
  });

  for (const width of [360, 1440]) {
    test(`prédiagnostic ${locale} ${width}px : choix du domaine et résultat lisibles`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: width === 360 ? 780 : 900 });
      await resetDiagnostic(page, locale);
      const group = page.getByRole("radiogroup");
      await expect(group.getByRole("radio")).toHaveCount(8);
      await group.getByRole("radio").first().focus();
      await page.keyboard.press("ArrowDown");
      await expect(group.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({ path: testInfo.outputPath(`prediag-domaine-${locale}-${width}.png`), fullPage: true });
      await page.locator("[data-choice='digital']").click();
      await page.getByRole("button", { name: continueLabel[locale] }).click();
      await answer(page, locale, "commerce");
      await answer(page, locale, "solo");
      for (const value of ["NO", "NO", "YES", "PARTIAL", "NO"]) await answer(page, locale, value);
      await page.locator("main").getByRole("button").last().click();
      await expect(page.locator("[data-priority]").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({ path: testInfo.outputPath(`prediag-resultat-${locale}-${width}.png`), fullPage: true });
    });
  }
}

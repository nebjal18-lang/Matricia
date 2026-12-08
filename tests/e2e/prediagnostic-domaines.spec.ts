import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Adaptive prediagnostic (docs/refonte-sans-catalogue/PLAN_PREDIAGNOSTIC_INTELLIGENT.md): every question and the
 * result come from the published rules, evaluated on the server. Path used below: routing question → first
 * situation, first situation question → second situation, every other question → « Je ne sais pas ».
 */
const domains = [
  { id: "finance", need: "ACC-CLEANUP", library: "ACC" },
  { id: "digital", need: "IT-BACKUP", library: "IT" },
  { id: "customers", need: "SALES-LEADGEN", library: "SALES" },
  { id: "legal_risk", need: "LEGAL-CONTRACT-REVIEW", library: "LEGAL" },
  { id: "team", need: "HR-PAYROLL", library: "HR" },
  { id: "operations", need: "LOG-CONTRACT-NEG", library: "LOG" },
  { id: "quality", need: "QHSE-CERT-PREP", library: "QHSE" },
] as const;

const continueLabel = { fr: "Continuer", ar: "متابعة" } as const;

async function resetDiagnostic(page: Page, locale: "fr" | "ar") {
  await page.goto(`/${locale}/diagnostic`);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.locator("[data-step='domain']")).toBeVisible();
}

/** Chooses a situation and waits for the next screen decided by the server. */
async function answer(page: Page, locale: "fr" | "ar", choice: string) {
  const step = await page.locator("[data-step]").getAttribute("data-step");
  await page.locator(`[data-choice="${choice}"]`).click();
  await page.getByRole("button", { name: continueLabel[locale], exact: true }).click();
  await expect(page.locator("[data-step]")).not.toHaveAttribute("data-step", step ?? "");
}

async function start(page: Page, locale: "fr" | "ar", domain: string, sector = "COMM", size = "TPE") {
  await resetDiagnostic(page, locale);
  await answer(page, locale, domain);
  await answer(page, locale, sector);
  await answer(page, locale, size);
}

/** Plays the reference path and returns the questions asked. */
async function playToResult(page: Page, locale: "fr" | "ar") {
  const asked: string[] = [];
  let situations = 0;
  for (let guard = 0; guard < 14; guard += 1) {
    const step = await page.locator("[data-step]").getAttribute("data-step");
    if (step === "result" || step === "domain-found") break;
    asked.push(step!);
    const kind = await page.locator("[data-step]").getAttribute("data-kind");
    const choice = kind === "A" ? "a" : situations++ === 0 ? "b" : "UNKNOWN";
    await answer(page, locale, choice);
  }
  return asked;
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
    test(`prédiagnostic adaptatif ${locale} ${domain.id} : besoin net et passage vers /besoin`, async ({ page }) => {
      await start(page, locale, domain.id);
      await expect(page.locator("main")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator("[data-choice='NONE']")).toBeVisible();
      await expect(page.locator("[data-choice='UNKNOWN']")).toBeVisible();
      const asked = await playToResult(page, locale);
      expect(asked.length).toBeGreaterThanOrEqual(5);
      expect(asked.length).toBeLessThanOrEqual(12);
      await expect(page.locator("[data-step='result']")).toBeVisible();
      await expect(page.locator(`[data-service='${domain.need}']`)).toHaveAttribute("data-level", "NET");
      await expectAccessible(page);
      await page.locator("[data-handoff]").click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/besoin\\?source=diagnostic&library=${domain.library}&serviceCode=${domain.need}&q=`));
      await expect(page.locator("textarea").first()).not.toHaveValue("");
    });
  }

  test(`prédiagnostic adaptatif ${locale} : « Aucune de ces situations » propose de nouvelles situations`, async ({ page }) => {
    await start(page, locale, "finance");
    await expect(page.locator("[data-step]")).toHaveAttribute("data-step", "ACC-S1");
    await answer(page, locale, "NONE");
    await expect(page.locator("[data-step]")).toHaveAttribute("data-step", "ACC-R1");
    await expect(page.locator("[data-step]")).toHaveAttribute("data-kind", "R");
    await page.getByRole("button", { name: locale === "fr" ? "Retour" : "رجوع", exact: true }).click();
    await expect(page.locator("[data-step]")).toHaveAttribute("data-step", "ACC-S1");
    await answer(page, locale, "UNKNOWN");
    await expect(page.locator("[data-step]")).toHaveAttribute("data-kind", "C");
  });

  test(`prédiagnostic adaptatif ${locale} : le bilan général propose un domaine puis l'approfondit`, async ({ page }) => {
    await start(page, locale, "general", "BTPI");
    await expect(page.locator("[data-step]")).toHaveAttribute("data-step", "G-OPS");
    await answer(page, locale, "a");
    await expect(page.locator("[data-step='domain-found']")).toBeVisible();
    await expectAccessible(page);
    await page.locator("[data-step='domain-found'] button").first().click();
    await expect(page.locator("[data-step]")).toHaveAttribute("data-step", /^(LOG|BTP)-/);
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-label", locale === "fr" ? /Question 2/ : /السؤال 2/);
  });

  test(`prédiagnostic adaptatif ${locale} : brouillon repris sur cet appareil`, async ({ page }) => {
    await start(page, locale, "digital");
    await answer(page, locale, "b");
    await page.reload();
    await page.getByRole("button", { name: locale === "fr" ? "Reprendre" : "الاستئناف", exact: true }).click();
    await expect(page.locator("[data-step]")).not.toHaveAttribute("data-step", "IT-S1");
    expect(await page.evaluate(() => window.localStorage.getItem("matricia.public-prediagnostic.v4"))).not.toContain("@");
  });

  for (const width of [360, 1440]) {
    test(`prédiagnostic adaptatif ${locale} ${width}px : clavier, question et résultat lisibles`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: width === 360 ? 780 : 900 });
      await resetDiagnostic(page, locale);
      const group = page.getByRole("radiogroup");
      await expect(group.getByRole("radio")).toHaveCount(8);
      await group.getByRole("radio").first().focus();
      await page.keyboard.press("ArrowDown");
      await expect(group.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.locator("[data-choice='digital']").click();
      await page.getByRole("button", { name: continueLabel[locale], exact: true }).click();
      await answer(page, locale, "COMM");
      await answer(page, locale, "SOLO");
      await expect(page.locator("main h1")).toBeFocused();
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({ path: testInfo.outputPath(`prediag-question-${locale}-${width}.png`), fullPage: true });
      await playToResult(page, locale);
      await expect(page.locator("[data-step='result']")).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
      await page.screenshot({ path: testInfo.outputPath(`prediag-resultat-${locale}-${width}.png`), fullPage: true });
    });
  }
}

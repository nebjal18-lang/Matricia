import { expect, test, type Page } from "@playwright/test";
import { getPublicJourneyCopy } from "../../../apps/web/modules/public/data/journey/copy";

test.setTimeout(90_000);

async function expectNoHorizontalOverflow(page: Page) {
  const width = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(width.content).toBeLessThanOrEqual(width.viewport);
}

for (const locale of ["fr", "ar"] as const) {
  test(`M12/M13/M14/M23/M24: diagnostic réel et besoin conservé ${locale}, sans soumission`, async ({ page, baseURL }, testInfo) => {
    expect(new URL(baseURL!).hostname, "Cette recette est réservée au serveur local isolé").toMatch(/^(localhost|127\.0\.0\.1|\[::1\])$/u);
    const copy = getPublicJourneyCopy(locale);
    const mutations: string[] = [];
    page.on("request", (request) => {
      // The prediagnostic evaluates each step through a read-only server action on its own page.
      if (request.method() === "POST" && new URL(request.url()).pathname === `/${locale}/diagnostic`) return;
      // The prediagnostic evaluates each step through a read-only server action on its own page.
      if (request.method() === "POST" && new URL(request.url()).pathname === `/${locale}/diagnostic`) return;
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) mutations.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });

    await page.goto(`/${locale}/diagnostic`);
    await page.evaluate(() => {
      localStorage.removeItem("matricia.public-prediagnostic.v4");
      localStorage.removeItem("matricia.public-need");
    });
    await page.reload();
    const next = page.getByRole("button", { name: copy.diagnostic.next, exact: true });
    const choose = async (choice: string) => {
      const step = await page.locator("[data-step]").getAttribute("data-step");
      await page.locator(`[data-choice="${choice}"]`).click();
      await next.click();
      await expect(page.locator("[data-step]")).not.toHaveAttribute("data-step", step ?? "");
    };
    await choose("operations");
    await choose("BTPI");
    await choose("PE");
    // The routing question and the first situation are chosen, every other one is « I do not know ».
    const shown: string[] = [];
    let situations = 0;
    for (let guard = 0; guard < 14; guard += 1) {
      const step = (await page.locator("[data-step]").getAttribute("data-step"))!;
      if (step === "result") break;
      shown.push(await page.locator("main h1").innerText());
      const kind = await page.locator("[data-step]").getAttribute("data-kind");
      await choose(kind === "A" ? "a" : situations++ === 0 ? "b" : "UNKNOWN");
    }
    await expect(page.locator("[data-step='result']")).toBeVisible();
    await expect(page.locator("[data-service]").first()).toHaveAttribute("data-level", /NET|PROBABLE/);
    await page.reload();
    await page.getByRole("button", { name: locale === "fr" ? "Reprendre" : "الاستئناف", exact: true }).click();
    await expect(page.locator("[data-step='result']")).toBeVisible();
    const answers = page.locator("details").filter({ hasText: locale === "fr" ? "Vos réponses" : "إجاباتكم" });
    await answers.locator("summary").click();
    for (const question of shown) await expect(answers).toContainText(question);
    await expectNoHorizontalOverflow(page);
    await page.locator("[data-handoff]").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/besoin\\?source=diagnostic&library=`));
    await expect(page.locator("textarea").first()).not.toHaveValue("");

    // Create the same French free-text draft first, then verify its Arabic
    // continuation. Only catalogue labels change language, never user input.
    await page.goto("/fr/besoin");
    const originalNeed = "Rénover un local et suivre les travaux à Casablanca.";
    await page.getByRole("textbox", { name: "1. Décrire le besoin", exact: true }).fill(originalNeed);
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: "Continuer", exact: true }).first().click();
    await page.locator("#need-library").selectOption("BTP");
    await page.locator("#need-service").selectOption("BTP-RENOV");
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("matricia.public-need") ?? "{}").classification?.serviceCode)).toBe("BTP-RENOV");
    if (locale === "ar") await page.goto("/ar/besoin");
    await expect(page.locator("#need-service")).toHaveValue("BTP-RENOV");
    if (locale === "ar") {
      await expect(page.locator('#need-service option[value="BTP-RENOV"]')).toHaveText("تجديد مبنى أو محل");
      await expect(page.getByRole("note")).toContainText("أسماء عربية معتمدة");
    }
    await expect(page.getByText(originalNeed, { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: copy.need.continue, exact: true }).first().click();
    await page.locator("#need-location").fill("Casablanca — الدار البيضاء");
    await page.locator("#need-timing").fill("Trois mois");
    await page.locator("#need-constraints").fill("Accès uniquement en journée");
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: copy.need.continue, exact: true }).first().click();
    await expect(page.getByRole("heading", { level: 2, name: `4. ${copy.need.stages.complete[0]}`, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: copy.need.docsStepTitle, exact: true })).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "5");
    await expectNoHorizontalOverflow(page);
    const seeRecap = locale === "fr" ? "Voir le récapitulatif" : "عرض الملخص";
    await page.getByRole("button", { name: seeRecap, exact: true }).first().click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
    await expect(page.getByText(originalNeed, { exact: true })).toBeVisible();
    await expect(page.getByText("Trois mois", { exact: true })).toBeVisible();
    await expect(page.getByText("Accès uniquement en journée", { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.screenshot({path:testInfo.outputPath("need-recap-verified.png"),fullPage:true});
    await page.getByRole("button", { name: copy.need.back, exact: true }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    await page.getByRole("button", { name: copy.need.back, exact: true }).click();
    await expect(page.locator("#need-location")).toHaveValue("Casablanca — الدار البيضاء");
    await expect(page.locator("#need-timing")).toHaveValue("Trois mois");
    await expect(page.locator("#need-constraints")).toHaveValue("Accès uniquement en journée");
    await expectNoHorizontalOverflow(page);
    expect(mutations, "La recette ne soumet ni diagnostic, ni demande, ni mutation métier").toEqual([]);
  });
}

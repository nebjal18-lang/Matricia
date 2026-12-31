// Administration › Catalogue › Prédiagnostic, against local Docker only.
// Run: FULL_CYCLE_SPEC=tests/e2e/prediagnostic-rules-admin.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle
// Four eyes: a library manager proposes a version, a second administrator decides. The proposal is refused here so
// the version visitors get never changes because of this test (approval is proven by pgTAP).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { localConfigured, localFixtures, openLocalSession } from "./helpers/local-native-session";

test.skip(!localConfigured, "local Docker runner only: FULL_CYCLE_SPEC=tests/e2e/prediagnostic-rules-admin.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle");
test.describe.configure({ mode: "serial" });

let fixtures: ReturnType<typeof localFixtures>;
test.beforeAll(() => { fixtures = localFixtures(); });
test.afterAll(async () => { await fixtures?.close(); });

async function expectAccessible(page: Page) {
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function liveVersion() {
  const [row] = await fixtures.sql`select (public.get_prediagnostic_rules_v1()->>'version')::int as version`;
  return row!.version as number;
}

test("fr : la bibliothèque propose, un second administrateur décide, la version en ligne ne change pas sans validation", async ({ browser }) => {
  const live = await liveVersion();
  const manager = await openLocalSession(browser, fixtures, "library", { platformRole: "LIBRARY_MANAGER" });
  const admin = await openLocalSession(browser, fixtures, "admin", { platformRole: "MATRICIA_ADMIN" });
  const managerPage = await manager.context.newPage();
  const adminPage = await admin.context.newPage();
  try {
    await managerPage.goto("/fr/administration/catalogue/prediagnostic");
    await expect(managerPage.locator("[data-live-version]")).toHaveAttribute("data-live-version", String(live));
    await expectAccessible(managerPage);
    const form = managerPage.locator("form").filter({ has: managerPage.locator("#prediag-thresholds-reason") });
    await managerPage.locator("details").filter({ has: form }).locator("summary").first().click();
    await form.locator("#prediag-maxQuestions").fill("14");
    await form.locator("#prediag-thresholds-reason").fill("Seuil de questions relevé pour le test local.");
    await form.getByRole("button", { name: "Proposer" }).click();
    await expect(managerPage.locator("[data-result]")).toHaveAttribute("data-result", "PROPOSED", { timeout: 15_000 });
    const pending = managerPage.locator("[data-pending-version]");
    await expect(pending).toBeVisible();
    await expect(pending.locator("[data-own-version]")).toBeVisible();
    await expect(pending.getByRole("button", { name: "Valider" })).toHaveCount(0);
    const proposed = Number(await pending.getAttribute("data-pending-version"));
    expect(await liveVersion()).toBe(live);

    await adminPage.goto(`/fr/administration/catalogue/prediagnostic?v=${proposed}&d=finance&s=COMM&t=TPE#simulateur`);
    await expect(adminPage.locator("[data-sim-step='0']")).toBeVisible();
    await adminPage.locator("[data-sim-option='b']").first().click();
    await expect(adminPage).toHaveURL(/r=ACC-S1%3Ab/u);
    await expect(adminPage.locator("[data-sim-step='1'] [data-service='ACC-CLEANUP']")).toBeVisible();
    await expect(adminPage.locator("[data-measure]")).toBeVisible();
    const decision = adminPage.locator(`[data-pending-version='${proposed}']`);
    const reason = decision.locator("textarea[name=reason]");
    await reason.fill("Refusé : contrôle du flux de double validation en local.");
    await expect(reason).toHaveValue(/double validation/u);
    await decision.getByRole("button", { name: "Refuser" }).click();
    await expect(adminPage.locator("[data-result]")).toHaveAttribute("data-result", "REJECTED", { timeout: 15_000 });
    await expect(adminPage.locator(`tr[data-version='${proposed}']`)).toHaveAttribute("data-status", "REJECTED");
    expect(await liveVersion()).toBe(live);
    await expectAccessible(adminPage);
  } finally {
    await manager.context.close();
    await admin.context.close();
  }
});

test("ar 360 : un auditeur lit les règles sans pouvoir proposer", async ({ browser }) => {
  const auditor = await openLocalSession(browser, fixtures, "auditor", { platformRole: "READ_ONLY_AUDITOR", viewport: { width: 360, height: 800 } });
  const page = await auditor.context.newPage();
  try {
    await page.goto("/ar/administration/catalogue/prediagnostic");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByText("قراءة فقط").first()).toBeVisible();
    await expect(page.locator("#prediag-thresholds-reason")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await expectAccessible(page);
  } finally { await auditor.context.close(); }
});

// Administration › Finance › Caisse 50/50, against local Docker only.
// Run: FULL_CYCLE_SPEC=tests/e2e/core-pot-screen.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle
// Two finance users carry one pot from opening to a confirmed payment. The pot is immutable and unique per
// organisation: the spec refuses to run on a database that already has one, so it never touches real figures.
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { localConfigured, localFixtures, openLocalSession, runId } from "./helpers/local-native-session";

test.skip(!localConfigured, "local Docker runner only: FULL_CYCLE_SPEC=tests/e2e/core-pot-screen.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle");

let fixtures: ReturnType<typeof localFixtures>;
test.beforeAll(() => { fixtures = localFixtures(); });
test.afterAll(async () => { await fixtures?.close(); });

async function expectUsable(page: Page, testInfo: TestInfo, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "no sideways scrolling").toBeLessThanOrEqual(1);
  // A wide table must scroll inside its card: the shell clips overflow, so the page width alone proves nothing.
  expect(await page.evaluate(() => [...document.querySelectorAll(".client-page .client-card")].filter((card) => {
    const box = card.getBoundingClientRect();
    return box.left < -1 || box.right > document.documentElement.clientWidth + 1;
  }).map((card) => card.getAttribute("aria-labelledby"))), "cards stay inside the screen").toEqual([]);
  const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
}

const expectResult = (page: Page, code: string) => expect(page.locator("#resultat")).toHaveAttribute("data-result", code, { timeout: 30_000 });

/** A subscription of 100 MAD or 300 MAD excluding VAT, booked in the paying client's own accounts. */
async function paidSubscription(actor: string, name: string, net: number) {
  const sql = fixtures.sql;
  const [organization, cash, revenue, tax, journal, fund, classification, policy] = Array.from({ length: 8 }, () => randomUUID());
  const gross = net + net / 5, hash = "1".repeat(64), paidAt = "2026-11-14 12:00+01";
  const snapshot = { fiscal_policy: { policy_snapshot: { recognition_accounts: { core: { code: "E2E_POT_CORE" } } } } };
  await sql.begin(async (tx) => {
    await tx`insert into public.organizations(id,legal_name,display_name,status,created_by)values(${organization!},${name},${name},'ACTIVE',${actor})`;
    await tx`insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values
      (${cash!},${organization!},'E2E_POT_CASH','Cash','ASSET','MAD'),(${revenue!},${organization!},'E2E_POT_CORE','Core','REVENUE','MAD'),(${tax!},${organization!},'E2E_POT_TAX','Tax','LIABILITY','MAD')`;
    await tx`insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
      values(${journal!},${organization!},'CREDIT_REVENUE_CLASSIFICATION','MAD','e2e-pot',${journal!},${randomUUID()},${paidAt},'Local test subscription',${actor})`;
    await tx`insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values
      (${organization!},${journal!},${cash!},'DEBIT',${gross},'MAD'),(${organization!},${journal!},${revenue!},'CREDIT',${net},'MAD'),(${organization!},${journal!},${tax!},'CREDIT',${net / 5},'MAD')`;
    await tx`insert into public.credit_revenue_policy_versions_v1(id,policy_kind,source_kind,source_version_id,version,currency,environment,valid_from,policy_snapshot,content_hash,reason,created_by,idempotency_key,correlation_id)
      values(${policy!},'FISCAL','SUBSCRIPTION',${randomUUID()},1,'MAD','DEVELOPMENT','2026-01-01','{}',${hash},'Local test pot policy',${actor},${`e2e-pot-${policy}`},${randomUUID()})`;
    await tx`insert into public.credit_economic_funding_sources_v1(id,source_kind,source_id,organization_id,source_version_id,financial_journal_id,gross_minor,currency,paid_at,source_snapshot,source_hash,correlation_id)
      values(${fund!},'SUBSCRIPTION',${`e2e-pot-${fund}`},${organization!},${randomUUID()},${journal!},${gross},'MAD',${paidAt},'{}',${hash},${randomUUID()})`;
    await tx`insert into public.credit_economic_classifications_v1(id,funding_source_id,version,fiscal_policy_id,allocation_policy_id,gross_minor,net_minor,tax_minor,core_minor,benefit_pool_minor,unallocated_credit_minor,classification_snapshot,content_hash,created_by,correlation_id)
      values(${classification!},${fund!},1,${policy!},${policy!},${gross},${net},${net / 5},${net},0,0,${tx.json(snapshot)},${hash},${actor},${randomUUID()})`;
    await tx`insert into private.credit_economic_classification_journals_v1(classification_id,financial_journal_id,source_hash)values(${classification!},${journal!},${hash})`;
    await tx`insert into public.credit_revenue_ledger_v1(funding_source_id,classification_id,entry_type,revenue_class,amount_minor,currency,source_key,source_hash,correlation_id)
      values(${fund!},${classification!},'CLASSIFY','CORE_SUBSCRIPTION_REVENUE',${net},'MAD',${classification!},${hash},${randomUUID()})`;
  });
}

test("deux personnes de la finance ouvrent la caisse, l'alimentent, la clôturent et confirment un versement", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "one pot per database: the phone width is checked inside the test");
  test.setTimeout(420_000);
  const [existing] = await fixtures.sql`select count(*)::int as books from public.platform_core_pot_books`;
  expect(existing!.books, "a clean local pot is required").toBe(0);
  const first = await openLocalSession(browser, fixtures, "finance-a", { platformRole: "FINANCE_MANAGER" });
  const second = await openLocalSession(browser, fixtures, "finance-b", { platformRole: "FINANCE_MANAGER" });
  const reader = await openLocalSession(browser, fixtures, "reader", { platformRole: "READ_ONLY_AUDITOR", viewport: { width: 360, height: 800 } });
  const platformId = randomUUID(), platformName = `E2E Caisse Plateforme ${runId}`;
  await fixtures.sql`insert into public.organizations(id,legal_name,display_name,status,created_by)values(${platformId},${platformName},${platformName},'ACTIVE',${first.userId})`;
  await paidSubscription(first.userId, `E2E Client Un ${runId}`, 10_000);
  await paidSubscription(first.userId, `E2E Client Deux ${runId}`, 30_000);

  try {
    const page = await first.context.newPage();
    page.setDefaultTimeout(60_000);
    await page.goto("/fr/administration/finance");
    await page.locator("details").filter({ has: page.locator("a[href$='/finance/caisse-partenaires']") }).locator("> summary").click();
    await page.getByRole("link", { name: "Caisse 50/50" }).click();
    await expect(page.getByRole("heading", { name: "Ouvrir la caisse" })).toBeVisible({ timeout: 60_000 });
    await expectUsable(page, testInfo, "1-ouverture");
    await page.getByLabel("Entreprise qui tient la caisse").selectOption(platformId);
    await page.getByLabel("Je confirme que cette entreprise est celle de la plateforme.").check();
    await page.getByRole("button", { name: "Ouvrir la caisse" }).click();
    await expectResult(page, "OPENED");

    // Receipts left by other local work stay out of this pot.
    for (const box of await page.locator("input[name='receipt']").all()) {
      if (!(await box.getAttribute("aria-label"))!.includes(runId)) await box.uncheck();
    }
    await page.getByRole("button", { name: "Ajouter à la caisse" }).click();
    await expectResult(page, "RECEIPTS_ADDED");
    await expect(page.locator("[data-open='revenue']")).toContainText("400,00");

    await page.getByLabel("Montant hors TVA (MAD)").fill("40");
    await page.getByLabel("Date de la dépense").fill("2026-11-15");
    await page.getByLabel("Motif et numéro de facture").fill("Publicité, facture E2E-1");
    await page.getByRole("button", { name: "Ajouter la dépense" }).click();
    await expectResult(page, "EXPENSE_ADDED");
    await expect(page.locator("[data-open='remainder']")).toContainText("360,00");

    await page.getByLabel("Motif (10 caractères au moins)").fill("Clôture de la période de test");
    await page.getByRole("button", { name: "Clôturer la période" }).click();
    await expectResult(page, "CLOSED");
    await expect(page.locator("[data-due='NEOXA_JALIL']")).toContainText("180,00");
    await expect(page.locator("[data-due='ASMA_MATRICIA']")).toContainText("180,00");

    await page.getByLabel("Montant versé (MAD)").fill("180");
    await page.getByLabel("Référence du virement").fill(`VIR-E2E-${runId}`);
    await page.getByRole("button", { name: "Noter le virement" }).click();
    await expectResult(page, "PAYMENT_PREPARED");
    const own = page.locator("[data-pending='NEOXA_JALIL']");
    await expect(own).toContainText("une autre personne de la finance doit le confirmer");
    await expect(own.getByRole("button", { name: "Confirmer le virement" })).toHaveCount(0);
    await expectUsable(page, testInfo, "2-premiere-personne");

    const confirmation = await second.context.newPage();
    confirmation.setDefaultTimeout(60_000);
    await confirmation.goto("/fr/administration/finance/caisse-partenaires");
    const pending = confirmation.locator("[data-pending='NEOXA_JALIL']");
    await pending.getByLabel("Justificatif du virement").setInputFiles({ name: "virement.pdf", mimeType: "application/pdf", buffer: Buffer.from("local test transfer receipt") });
    await expect(pending).toContainText("Empreinte du justificatif calculée.");
    await pending.getByRole("button", { name: "Confirmer le virement" }).click();
    await expectResult(confirmation, "PAYMENT_CONFIRMED");
    await expect(confirmation.locator("[data-due='NEOXA_JALIL'] strong")).toContainText("0,00");
    await expect(confirmation.locator("[data-pending]")).toHaveCount(0);
    await expectUsable(confirmation, testInfo, "3-confirme");

    const phone = await reader.context.newPage();
    phone.setDefaultTimeout(60_000);
    await phone.goto("/ar/administration/finance/caisse-partenaires");
    await expect(phone.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(phone.getByRole("heading", { name: "غير مُقفل بعد" })).toBeVisible({ timeout: 60_000 });
    await expect(phone.locator("#pot-receipts-title ~ form, #pot-expense-title, #pot-close-title")).toHaveCount(0);
    await expectUsable(phone, testInfo, "4-arabe-360");

    const [ledger] = await fixtures.sql`select coalesce(sum(amount_minor),0)::text as due,count(*) filter(where entry_type='PAYOUT')::int as payouts
      from public.platform_core_pot_distribution_ledger_entries`;
    expect(ledger).toMatchObject({ due: "18000", payouts: 1 });
  } finally {
    await first.context.close();
    await second.context.close();
    await reader.context.close();
  }
});

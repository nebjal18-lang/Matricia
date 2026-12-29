// Statut TVA du sous-traitant : déclaration, validation par la finance, envoi du devis exonéré, clôture et nouvelle règle. Local Docker seulement.
// Run: FULL_CYCLE_SPEC=tests/e2e/provider-vat-status.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle
// The consultation is a SQL fixture and the accountant's validation of the exemption rule is simulated through the
// governed tax command; the rule is put back to its previous state afterwards.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { localConfigured, localFixtures, openLocalSession, runId } from "./helpers/local-native-session";

test.skip(!localConfigured, "local Docker runner only: FULL_CYCLE_SPEC=tests/e2e/provider-vat-status.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle");

let fixtures: ReturnType<typeof localFixtures>;
test.beforeAll(() => { fixtures = localFixtures(); });
test.afterAll(async () => { await fixtures?.close(); });

const phone = { width: 360, height: 800 };
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function expectUsable(page: Page, name: string, path: (name: string) => string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name}: no sideways scrolling`).toBeLessThanOrEqual(1);
  const audit = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`), name).toEqual([]);
  await page.screenshot({ path: path(`${name}.png`), fullPage: true });
}

test("un sous-traitant exonéré, validé par la finance, envoie son devis à 0 %, puis la finance clôt l'exonération", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "both widths are set inside the test");
  test.setTimeout(600_000);
  const shot = (name: string) => testInfo.outputPath(name);
  const sql = fixtures.sql;
  const provider = await openLocalSession(browser, fixtures, "vat-provider", { viewport: phone });
  const finance = await openLocalSession(browser, fixtures, "vat-finance", { viewport: { width: 1280, height: 900 }, platformRole: "FINANCE_MANAGER" });
  const reviewer = await openLocalSession(browser, fixtures, "vat-reviewer", { platformRole: "SUPER_ADMIN" });

  const ns = randomBytes(4).toString("hex");
  const digits = String(Number.parseInt(ns, 16)).padStart(10, "0");
  const tokens: Record<string, string> = { ns, ice: `99700${digits}`, taxId: digits.slice(-8), run: runId, RUN: runId.toUpperCase(), provider: provider.userId, finance: finance.userId, super: reviewer.userId };
  const fixture = readFileSync(resolve(process.cwd(), "tests/e2e/helpers/provider-vat-status-fixture.sql"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, key: string) => tokens[key]!);
  const organization = `${ns}-0002-4000-8000-000000000002`, consultation = `${ns}-0008-4000-8000-000000000001`, providerName = `TEST TVA Prestataire ${runId}`;

  const [before] = await sql<{ id: string; status: string; professional_validation_status: string; approved_by: string | null; approved_at: Date | null; validation_reference: string | null; row_version: number }[]>`
    select id,status,professional_validation_status,approved_by,approved_at,validation_reference,row_version from public.tax_rule_versions
    where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' order by version desc limit 1`;
  expect(before, "the exemption rule is shipped by the migration").toBeTruthy();
  const rule = before!;
  const proposalReference = `TEST E2E CGI art. 91-II-3° ${runId}`;
  try {
    await sql.begin(async (tx) => {
      await tx.unsafe(fixture);
      if (rule.status !== "ACTIVE") {
        await tx`select set_config('request.jwt.claims',${JSON.stringify({ sub: finance.userId, role: "authenticated", aal: "aal2" })},true)`;
        await tx`select public.decide_morocco_tax_rule(null,${rule.id}::uuid,'APPROVE','VALIDATED','TEST/CGI/91-II-3','Validation de test, parcours navigateur local',${rule.row_version},${`vat-e2e-rule-${runId}`})`;
      }
    });

    const providerPage = await provider.context.newPage(), financePage = await finance.context.newPage();
    for (const page of [providerPage, financePage]) page.setDefaultTimeout(60_000);
    const base = process.env.E2E_BASE_URL!;
    const statusUrl = `${base}/fr/sous-traitant/statut-tva?organizationId=${organization}`;

    // 1) The provider declares the exemption with its analysed proof.
    await providerPage.goto(statusUrl);
    await providerPage.locator('[name="effectiveFrom"]').fill("2026-01-01");
    await providerPage.locator('[name="turnover_2025"]').fill("300000");
    await providerPage.locator('[name="evidenceId"]').selectOption(`${ns}-0009-4000-8000-000000000002`);
    await providerPage.locator('[name="accuracy"]').check();
    await expectUsable(providerPage, "declaration-fr-360", shot);
    await providerPage.getByRole("button", { name: "Transmettre à la finance" }).click();
    await expect(providerPage.getByText("En attente").first()).toBeVisible();

    // 2) Finance reads the queue and validates.
    await financePage.goto(`${base}/fr/administration/statuts-tva`);
    const card = financePage.locator("article").filter({ hasText: providerName });
    await expect(card).toBeVisible();
    await card.locator('[name="reference"]').fill(`TEST/VAT/E2E/${runId}`);
    await card.locator('[name="reason"]').fill("Contrôle du justificatif de chiffre d’affaires.");
    await expectUsable(financePage, "validation-fr", shot);
    await card.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(card.getByText("Validé").first()).toBeVisible();

    // 3) The regime applies today, in both languages.
    await providerPage.goto(statusUrl);
    await expect(providerPage.getByText("Exonéré de TVA (art. 91-II-3° du CGI)").first()).toBeVisible();
    await providerPage.goto(`${base}/ar/sous-traitant/statut-tva?organizationId=${organization}`);
    await expect(providerPage.getByText("معفى من الضريبة على القيمة المضافة").first()).toBeVisible();
    await expectUsable(providerPage, "statut-ar-360", shot);

    // 4) The quote offers only the exemption rule and is saved at 0 %.
    await providerPage.setViewportSize({ width: 1280, height: 900 });
    await providerPage.goto(`${base}/fr/sous-traitant/consultations/${consultation}?organizationId=${organization}`);
    const form = providerPage.locator("form").filter({ has: providerPage.locator('input[name="rfqProviderId"]') });
    const next = form.getByRole("button", { name: "Suivant" });
    await form.locator('[name="solution"]').fill("Audit et rapport pour le client.");
    await form.locator('[name="deliverables"]').fill("Rapport d’audit");
    await next.click();
    await form.locator('[name="paymentTerms"]').fill("Paiement à réception de la facture.");
    await form.locator('[name="warranty"]').fill("Garantie de trente jours");
    await form.locator('[name="correctionTerms"]').fill("Une reprise incluse");
    await form.locator('[name="proposedStartDate"]').fill(day(10));
    await form.locator('[name="durationDays"]').fill("10");
    await form.locator('[name="validUntil"]').fill(`${day(30)}T18:00`);
    await next.click();
    await form.locator('[name="lineLabel"]').fill("Forfait audit");
    await form.locator('[name="quantity"]').fill("1");
    await form.locator('[name="unitCode"]').fill("FORFAIT");
    await form.locator('[name="unitPrice"]').fill("100");
    const tax = form.locator('select[name="taxRuleVersionId"]');
    await expect.poll(() => tax.locator("option").evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).filter(Boolean))).toEqual([rule.id]);
    await tax.selectOption(rule.id);
    await next.click();
    await form.locator('[name="changeReason"]').fill("Première version du devis");
    await expect(form.getByText("Vous êtes exonéré de TVA à cette date")).toBeVisible();
    await form.getByRole("button", { name: "Créer la nouvelle version" }).click();

    await expect.poll(async () => (await sql`select 1 from public.quote_versions v join public.quotes q on q.id=v.quote_id where q.rfq_provider_id=${consultation}`).length, { timeout: 60_000 }).toBe(1);
    const [saved] = await sql<{ rate: number; item_rule: string; tax: string; total: string; regime: string }[]>`
      select i.tax_rate_basis_points rate,i.tax_rule_version_id item_rule,v.tax_minor::text tax,v.total_minor::text total,v.calculation_basis->'provider_vat_status_snapshot'->>'status' regime
      from public.quote_versions v join public.quotes q on q.id=v.quote_id join public.quote_items i on i.quote_version_id=v.id where q.rfq_provider_id=${consultation}`;
    expect(saved).toEqual({ rate: 0, item_rule: rule.id, tax: "0", total: "10000", regime: "EXEMPT" });

    // 5) The exempt quote is sent to the client with the provider's verified identity.
    await providerPage.goto(`${base}/fr/sous-traitant/consultations/${consultation}?organizationId=${organization}`);
    const submission = providerPage.locator("form").filter({ has: providerPage.locator('[name="registeredAddress"]') });
    await submission.locator('[name="registeredAddress"]').fill("10 rue de test, Casablanca");
    await submission.locator('[name="confirmed"]').check();
    await submission.getByRole("button", { name: "Soumettre ce devis" }).click();
    await expect
      .poll(async () => (await sql`select 1 from public.provider_quote_identity_snapshots s join public.quotes q on q.id=s.quote_id where q.rfq_provider_id=${consultation}`).length, { timeout: 60_000 })
      .toBe(1);
    const [sent] = await sql<{ tax: string; total: string }[]>`
      select v.tax_minor::text tax,v.total_minor::text total from public.quote_versions v join public.quotes q on q.id=v.quote_id
      join public.provider_quote_identity_snapshots s on s.quote_version_id=v.id where q.rfq_provider_id=${consultation}`;
    expect(sent).toEqual({ tax: "0", total: "10000" });

    // 6) The finance screen works in Arabic on a phone.
    await financePage.setViewportSize(phone);
    await financePage.goto(`${base}/ar/administration/statuts-tva`);
    await expect(financePage.locator("article").filter({ hasText: providerName })).toBeVisible();
    await expectUsable(financePage, "validation-ar-360", shot);

    // 7) Finance ends the exemption; the provider sees why.
    await financePage.setViewportSize({ width: 1280, height: 900 });
    await financePage.goto(`${base}/fr/administration/statuts-tva`);
    await card.getByText("Mettre fin à l’exonération").click();
    await card.locator('[name="endsOn"]').fill(day(5));
    await card.locator('form:has([name="endsOn"]) [name="reference"]').fill(`TEST/VAT/END/${runId}`);
    await card.locator('form:has([name="endsOn"]) [name="reason"]').fill("Seuil dépassé constaté par la finance.");
    await expectUsable(financePage, "cloture-fr", shot);
    await card.getByRole("button", { name: "Confirmer la fin" }).click();
    await expect(card.getByText("Clôturée par la finance")).toBeVisible();
    await providerPage.goto(statusUrl);
    await expect(providerPage.getByText("Clôturée par la finance")).toBeVisible();

    // 8) A new threshold is proposed as a draft; the rule in force does not move.
    await financePage.getByText("Proposer une nouvelle version de la règle").click();
    await financePage.locator('[name="ceiling"]').fill("600000");
    await financePage.locator('[name="legalReference"]').fill(proposalReference);
    await financePage.locator('[name="changeReason"]').fill("Essai local d’un nouveau seuil");
    await expectUsable(financePage, "nouvelle-regle-fr", shot);
    await financePage.getByRole("button", { name: "Proposer la version" }).click();
    await expect(financePage.getByText("Version proposée en brouillon.")).toBeVisible();
    const [proposal] = await sql<{ status: string; ceiling: string; delay: string }[]>`
      select status,conditions->>'annual_turnover_ceiling_minor' ceiling,conditions->>'option_effect_delay_days' delay
      from public.tax_rule_versions where legal_reference=${proposalReference}`;
    expect(proposal).toEqual({ status: "DRAFT", ceiling: "60000000", delay: "30" });
  } finally {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role=replica`;
      await tx`delete from public.tax_rule_versions where legal_reference=${proposalReference}`;
      await tx`update public.tax_rule_versions set status=${rule.status},professional_validation_status=${rule.professional_validation_status},approved_by=${rule.approved_by},
        approved_at=${rule.approved_at},validation_reference=${rule.validation_reference},row_version=${rule.row_version} where id=${rule.id}`;
      if (rule.status !== "ACTIVE") await tx`delete from public.tax_rule_validation_events where tax_rule_version_id=${rule.id}`;
    });
    await Promise.all([provider.context.close(), finance.context.close(), reviewer.context.close()]);
  }
});

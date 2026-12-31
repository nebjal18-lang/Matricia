// Conditions et obligations d'un contrat : un client et un sous-traitant, local Docker seulement.
// Run: FULL_CYCLE_SPEC=tests/e2e/contract-conditions.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle
// The contract itself is a SQL fixture (its quote chain is covered elsewhere); every condition, decision and
// obligation step goes through the screens.
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { localConfigured, localFixtures, openLocalSession, runId } from "./helpers/local-native-session";
import { insertSelectedQuote } from "./helpers/local-selected-quote";

test.skip(!localConfigured, "local Docker runner only: FULL_CYCLE_SPEC=tests/e2e/contract-conditions.spec.ts node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle");

let fixtures: ReturnType<typeof localFixtures>;
test.beforeAll(() => { fixtures = localFixtures(); });
test.afterAll(async () => { await fixtures?.close(); });

const phone = { width: 360, height: 800 };
const file = (name: string, content: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from(content, "utf8") });

async function expectUsable(page: Page, name: string, path: (name: string) => string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name}: no sideways scrolling`).toBeLessThanOrEqual(1);
  // The shell clips overflow, so every control is also checked against the screen edges.
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".client-page :is(input,select,textarea,button,a,summary)")]
    .filter((element) => element.getClientRects().length && !element.classList.contains("sr-only"))
    .filter((element) => { const box = element.getBoundingClientRect(); return box.width > 0 && (box.left < -1 || box.right > document.documentElement.clientWidth + 1); })
    .map((element) => element.outerHTML.slice(0, 120))), `${name}: controls stay on screen`).toEqual([]);
  const audit = await new AxeBuilder({ page }).include(".client-page").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(audit.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`), name).toEqual([]);
  await page.screenshot({ path: path(`${name}.png`), fullPage: true });
}

/** Sends the command form and waits for the confirmation the page shows after reloading. */
async function confirmed(page: Page, message: string) {
  await expect(page.locator(".client-page [role=status]").filter({ hasText: message })).toBeVisible({ timeout: 60_000 });
}

async function fillProposal(page: Page) {
  const fold = page.locator("#proposer-conditions");
  await expect(fold).toBeVisible({ timeout: 60_000 });
  if (!(await fold.evaluate((element) => (element as HTMLDetailsElement).open))) await fold.locator(":scope > summary").click();
  await page.getByLabel("Date d’effet", { exact: true }).fill("2027-01-04");
  await page.getByLabel("Conditions de suspension", { exact: true }).fill("Non-paiement après mise en demeure.");
  await page.getByLabel("Conditions de résiliation", { exact: true }).fill("Manquement grave non corrigé.");
  const obligation = page.getByRole("group", { name: "Obligation 1", exact: true });
  await obligation.getByLabel("Ce qui doit être fait").fill("Remettre le rapport d’audit");
  await obligation.getByLabel("Échéance", { exact: true }).fill("2027-02-15");
  await obligation.getByLabel("Critères de réception").fill("Rapport complet, signé et daté.");
}

test("le client et le sous-traitant conviennent des conditions puis suivent l'obligation", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "both widths are set inside the test");
  test.setTimeout(600_000);
  const shot = (name: string) => testInfo.outputPath(name);
  const sql = fixtures.sql;
  const client = await openLocalSession(browser, fixtures, "conditions-client", { viewport: phone, clientOrganization: true });
  const provider = await openLocalSession(browser, fixtures, "conditions-provider", { viewport: { width: 1280, height: 900 } });
  const [providerOrganization, membership, contract, version, quoteVersion] = Array.from({ length: 5 }, () => randomUUID()) as [string, string, string, string, string];
  const clientName = `TEST Conditions Client ${runId}`, providerName = `TEST Conditions Prestataire ${runId}`;

  await sql.begin(async (tx) => {
    await tx`set local session_replication_role=replica`;
    await tx`update public.organizations set status='ACTIVE' where id=${client.organizationId}`;
    await tx`insert into public.organizations(id,legal_name,display_name,status,created_by)values(${providerOrganization},${providerName},${providerName},'ACTIVE',${provider.userId})`;
    await tx`insert into public.organization_memberships(id,organization_id,user_id,status)values(${membership},${providerOrganization},${provider.userId},'ACTIVE')`;
    await tx`insert into public.organization_member_roles(membership_id,role_code,granted_by)values(${membership},'PROVIDER_OWNER',${provider.userId})`;
    await insertSelectedQuote(tx, { quoteVersionId: quoteVersion, clientOrganizationId: client.organizationId!, clientUserId: client.userId, providerOrganizationId: providerOrganization, providerUserId: provider.userId, priceMinor: 1000000 });
    await tx`insert into public.contracts(id,client_organization_id,provider_organization_id,status,created_by)values(${contract},${client.organizationId},${providerOrganization},'ACTIVE',${client.userId})`;
    await tx`insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
      values(${version},${contract},1,${quoteVersion},'{}','{}','{}',1000000,'MAD','{}',${"4".repeat(64)},'Version de test',${client.userId})`;
    await tx`insert into public.contract_parties(contract_version_id,organization_id,party_role,legal_snapshot)values
      (${version},${client.organizationId},'CLIENT',${tx.json({ display_name: clientName })}),(${version},${providerOrganization},'PROVIDER',${tx.json({ display_name: providerName })})`;
  });

  const clientPage = await client.context.newPage(), providerPage = await provider.context.newPage();
  for (const page of [clientPage, providerPage]) page.setDefaultTimeout(60_000);
  const clientUrl = `/fr/client/contrats/${contract}/conditions?organizationId=${client.organizationId}`;
  const providerUrl = `/fr/sous-traitant/contrats/${contract}/conditions?organizationId=${providerOrganization}`;
  const base = process.env.E2E_BASE_URL!;

  // The provider reaches the screen from its contract file and proposes, with one annex.
  await providerPage.goto(`${base}/fr/sous-traitant/contrats/${contract}?organizationId=${providerOrganization}`);
  await providerPage.getByRole("link", { name: "Conditions et obligations", exact: true }).click();
  await expect(providerPage.locator("#proposer-conditions")).toBeVisible({ timeout: 60_000 });
  await fillProposal(providerPage);
  await providerPage.getByRole("button", { name: "Ajouter une annexe" }).click();
  await providerPage.getByLabel("Titre en français").fill("Périmètre détaillé");
  await providerPage.getByLabel("Titre en arabe").fill("النطاق المفصل");
  await providerPage.getByLabel("Fichier de l’annexe").setInputFiles(file("perimetre.txt", `Annexe ${runId}`));
  await expect(providerPage.getByText("Empreinte calculée pour")).toBeVisible();
  await expectUsable(providerPage, "01-provider-proposal-form", shot);
  await providerPage.setViewportSize(phone);
  await expectUsable(providerPage, "02-provider-proposal-form-phone", shot);
  await providerPage.setViewportSize({ width: 1280, height: 900 });
  await providerPage.getByRole("button", { name: "Envoyer la proposition" }).click();
  await confirmed(providerPage, "Proposition envoyée.");
  await expect(providerPage.getByText(`En attente de la réponse de ${clientName}`)).toBeVisible();
  const [bound] = await sql`select count(*)::int as n from public.contract_obligation_definitions where contract_id=${contract}`;
  expect(bound!.n, "nothing binds anyone before agreement").toBe(0);

  // The client, on a phone, reads it (in Arabic too), checks the annex file and rejects.
  await clientPage.goto(`${base}/fr/client/contrats?organizationId=${client.organizationId}`);
  await clientPage.getByRole("link", { name: "Conditions et obligations", exact: true }).first().click();
  await expect(clientPage.getByRole("heading", { name: "Proposition en attente" })).toBeVisible({ timeout: 60_000 });
  await expect(clientPage.getByText("Remettre le rapport d’audit").first()).toBeVisible();
  await clientPage.locator("summary", { hasText: "Vérifier qu’un fichier est bien celui-ci" }).click();
  await clientPage.locator("details[open] input[type=file]").setInputFiles(file("recu.txt", `Annexe ${runId}`));
  await expect(clientPage.getByText("C’est le même fichier.")).toBeVisible();
  await expectUsable(clientPage, "03-client-pending-phone", shot);
  await clientPage.goto(`${base}${clientUrl.replace("/fr/", "/ar/")}`);
  await expect(clientPage.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(clientPage.getByRole("heading", { name: "اقتراح في انتظار الرد" })).toBeVisible({ timeout: 60_000 });
  await expectUsable(clientPage, "04-client-pending-phone-ar", shot);
  await clientPage.goto(`${base}${clientUrl}`);
  await clientPage.getByRole("radio", { name: "Refuser" }).check();
  await clientPage.getByLabel("Motif (visible par les deux parties)").fill("Le délai d’examen doit être précisé.");
  await clientPage.getByRole("button", { name: "Enregistrer ma réponse" }).click();
  await confirmed(clientPage, "Votre réponse est enregistrée.");
  await expect(clientPage.getByRole("heading", { name: "Propositions précédentes" })).toBeVisible();

  // The provider proposes again, withdraws it, then sends a final proposal.
  await providerPage.goto(`${base}${providerUrl}`);
  await fillProposal(providerPage);
  await providerPage.getByRole("button", { name: "Envoyer la proposition" }).click();
  await confirmed(providerPage, "Proposition envoyée.");
  await providerPage.getByLabel("Motif (visible par les deux parties)").fill("Je corrige une date.");
  await providerPage.getByRole("button", { name: "Retirer la proposition" }).click();
  await confirmed(providerPage, "Votre réponse est enregistrée.");
  await fillProposal(providerPage);
  await providerPage.getByRole("button", { name: "Envoyer la proposition" }).click();
  await confirmed(providerPage, "Proposition envoyée.");

  // The client accepts using the keyboard only.
  await clientPage.goto(`${base}${clientUrl}`);
  await expect(clientPage.getByRole("heading", { name: "Proposition en attente" })).toBeVisible({ timeout: 60_000 });
  const accept = clientPage.getByRole("radio", { name: "Accepter" });
  await accept.focus();
  await clientPage.keyboard.press("Space");
  await clientPage.keyboard.press("Tab");
  await expect(clientPage.getByLabel("Motif (visible par les deux parties)")).toBeFocused();
  await clientPage.keyboard.type("Conditions conformes.");
  await clientPage.keyboard.press("Tab");
  await expect(clientPage.getByRole("checkbox")).toBeFocused();
  await clientPage.keyboard.press("Space");
  await clientPage.keyboard.press("Tab");
  await expect(clientPage.getByRole("button", { name: "Enregistrer ma réponse" })).toBeFocused();
  await clientPage.keyboard.press("Enter");
  await confirmed(clientPage, "Votre réponse est enregistrée.");
  await expect(clientPage.getByRole("heading", { name: "Conditions convenues" })).toBeVisible();
  await expectUsable(clientPage, "05-client-agreed-phone", shot);

  // The obligor proves delivery, in Arabic on a phone.
  await providerPage.setViewportSize(phone);
  await providerPage.goto(`${base}${providerUrl.replace("/fr/", "/ar/")}`);
  const obligationAr = providerPage.getByRole("article", { name: "Remettre le rapport d’audit" });
  await obligationAr.getByLabel("الخطوة المراد تسجيلها").selectOption("EVIDENCE_SUBMITTED");
  await obligationAr.getByLabel("وثيقة الإثبات").setInputFiles(file("rapport.txt", `Rapport ${runId}`));
  await expect(obligationAr.getByText("تم حساب بصمة")).toBeVisible();
  await obligationAr.getByLabel("السبب (يظهر للطرفين)").fill("Rapport remis ce jour.");
  await expectUsable(providerPage, "06-provider-evidence-phone-ar", shot);
  await obligationAr.getByRole("button", { name: "تسجيل الخطوة" }).click();
  await confirmed(providerPage, "تم تسجيل الخطوة.");
  await expect(obligationAr).toHaveAttribute("data-status", "IN_REVIEW");

  // The beneficiary checks the file received and accepts the delivery.
  await clientPage.goto(`${base}${clientUrl}`);
  const obligation = clientPage.getByRole("article", { name: "Remettre le rapport d’audit" });
  await obligation.locator("summary", { hasText: "Vérifier qu’un fichier est bien celui-ci" }).click();
  await obligation.locator("details[open] input[type=file]").setInputFiles(file("autre.txt", "Autre contenu"));
  await expect(obligation.getByText("Ce fichier est différent.")).toBeVisible();
  await obligation.getByLabel("Étape à enregistrer").selectOption("ACCEPTED");
  await obligation.getByLabel("Motif (visible par les deux parties)").fill("Rapport conforme aux critères.");
  await obligation.getByRole("button", { name: "Enregistrer l’étape" }).click();
  await confirmed(clientPage, "Étape enregistrée.");
  await expect(obligation).toHaveAttribute("data-status", "ACCEPTED");
  await expect(obligation.locator("form"), "a received obligation takes no further step").toHaveCount(0);
  await expectUsable(clientPage, "07-client-obligation-accepted-phone", shot);

  const journal = await sql<{ event_type: string }[]>`select event_type from public.contract_obligation_events where contract_id=${contract} order by id`;
  expect(journal.map((event) => event.event_type)).toEqual(["EVIDENCE_SUBMITTED", "ACCEPTED"]);
  const decisions = await sql<{ decision: string }[]>`select decision from public.contract_lifecycle_proposal_decisions where contract_id=${contract} order by decided_at`;
  expect(decisions.map((row) => row.decision)).toEqual(["REJECTED", "WITHDRAWN", "ACCEPTED"]);

  // A third organisation reads nothing.
  const outsider = await openLocalSession(browser, fixtures, "conditions-outsider", { clientOrganization: true });
  const outsiderPage = await outsider.context.newPage();
  await outsiderPage.goto(`${base}/fr/client/contrats/${contract}/conditions?organizationId=${outsider.organizationId}`);
  await expect(outsiderPage.getByRole("heading", { name: "Contrat non accessible" })).toBeVisible({ timeout: 60_000 });
  await expect(outsiderPage.getByText("Remettre le rapport d’audit")).toHaveCount(0);

  await Promise.all([client.context.close(), provider.context.close(), outsider.context.close()]);
});

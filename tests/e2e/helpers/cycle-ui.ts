import { randomUUID } from "node:crypto";
// Screen drivers of the franchise full cycle: every step here is done in the real UI,
// by the actor who owns it. Outcomes are read back from the local database, never
// from a success message alone.
import { expect as baseExpect, type Locator, type Page } from "@playwright/test";
// @ts-expect-error JavaScript helper shared with the provider qualification runners.
import { localFixturePdf } from "./local-fixture-pdf.mjs";

// `next dev` can take well over the 5 s default to repaint a screen it has to recompile.
const expect = baseExpect.configure({ timeout: 90_000 });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sql = any;

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const waitFor = async (read: () => Promise<unknown>, message: string) => {
  await expect.poll(async () => Boolean(await read()), { message, timeout: 45_000 }).toBe(true);
};

/** Fills every visible, still empty, required control of a form with neutral test values. */
export async function fillRequired(form: Locator) {
  const controls = form.locator("input[required], select[required], textarea[required]");
  for (let index = 0; index < await controls.count(); index += 1) {
    const control = controls.nth(index);
    if (!(await control.isVisible()) || !(await control.isEnabled())) continue;
    const kind = await control.evaluate((element) => element.tagName === "INPUT" ? (element as HTMLInputElement).type : element.tagName);
    if (kind === "checkbox" || kind === "radio") { await control.check(); continue; }
    if (await control.inputValue()) continue;
    if (kind === "SELECT") await control.selectOption({ index: 1 });
    else if (kind === "date") await control.fill(day(14));
    else if (kind === "number") await control.fill("3");
    else await control.fill("Précision fournie par le client pour le test local.");
  }
}

/** Free-text need (public journey), then the request form. Returns the created request id. */
export async function requestFromFreeText(input: { page: Page; sql: Sql; organizationId: string; need: string; library: string; serviceCode: string; regionCode: string; alreadyOnNeed?: boolean }) {
  const { page, sql, organizationId } = input;
  if (!input.alreadyOnNeed) {
    await page.goto("/fr/besoin");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  }
  const need = page.locator("textarea.journey-textarea");
  await expect(need).toBeVisible();
  if ((await need.inputValue()).trim().length < 10) await need.fill(input.need);
  const confirm = page.getByRole("button", { name: "Valider", exact: true });
  for (let guard = 0; guard < 8 && !(await confirm.isVisible()); guard += 1) {
    const library = page.locator("#need-library");
    if (await library.isVisible()) {
      await library.selectOption(input.library);
      await page.locator("#need-service").selectOption(input.serviceCode);
    }
    const location = page.locator("#need-location");
    if (await location.isVisible()) await location.fill("Casablanca");
    const timing = page.locator("#need-timing");
    if (await timing.isVisible()) await timing.fill("Sous un mois");
    await page.locator("button.journey-primary").first().click();
    await page.waitForTimeout(400);
  }
  await confirm.click();
  // A signed-in client is usually taken straight to the request form; otherwise the need is saved by hand.
  const save = page.getByRole("button", { name: "Enregistrer ce besoin" });
  await expect.poll(async () => page.url().includes("/client/demandes/nouvelle") || await save.isVisible(), { message: "need saved", timeout: 30_000 }).toBe(true);
  if (!page.url().includes("/client/demandes/nouvelle")) {
    await save.click();
    await page.locator("a[href*='/client/demandes/nouvelle?']").first().click();
  }

  const form = page.locator("form.client-wizard");
  await expect(form).toBeVisible();
  const count = async () => (await sql`select count(*)::int n from public.service_requests where client_organization_id=${organizationId}::uuid`)[0].n as number;
  const before = await count();
  // Missing information blocks the request: without the region nothing is created.
  const region = form.locator("select[name=regionCode]");
  if (!(await region.inputValue())) {
    await form.locator("button.client-cta").click();
    expect(await region.evaluate((element) => (element as HTMLSelectElement).validity.valueMissing), "region is required").toBe(true);
    expect(await count(), "nothing is created while information is missing").toBe(before);
  }
  const description = form.locator("textarea[name=description]");
  if ((await description.inputValue()).trim().length < 10) await description.fill(input.need);
  await form.locator("input[name=desiredDate]").fill(day(14));
  await form.locator("input[name=budget]").fill("20000");
  await region.selectOption(input.regionCode);
  await form.locator("button.client-cta").click();
  await waitFor(async () => (await count()) > before, "request created from the need");
  const [row] = await sql`select id::text from public.service_requests where client_organization_id=${organizationId}::uuid order by created_at desc limit 1`;
  return row.id as string;
}

/** Guided prediagnostic by a signed-in client, saved to its history, then continued as a need. */
export async function saveGuidedPrediagnostic(page: Page, choices: { domain: string; sector: string; size: string }, serviceCode: string) {
  await page.goto("/fr/diagnostic");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const answer = async (choice: string) => {
    const before = await page.locator("[data-step]").getAttribute("data-step");
    await page.locator(`[data-choice="${choice}"]`).click();
    await page.getByRole("button", { name: "Continuer", exact: true }).click();
    await expect(page.locator("[data-step]")).not.toHaveAttribute("data-step", before ?? "");
  };
  for (const choice of [choices.domain, choices.sector, choices.size]) await answer(choice);
  let situations = 0;
  for (let guard = 0; guard < 14; guard += 1) {
    if ((await page.locator("[data-step]").getAttribute("data-step")) === "result") break;
    const kind = await page.locator("[data-step]").getAttribute("data-kind");
    await answer(kind === "A" ? "a" : situations++ === 0 ? "b" : "UNKNOWN");
  }
  await expect(page.locator("[data-step='result']")).toBeVisible();
  const block = page.locator("[data-save-block]");
  await block.locator("[data-save]").click();
  await expect(block.locator("[data-saved]")).toBeVisible();
  await block.locator("[data-saved] a").click();
  const summary = page.locator("[data-adaptive-intake]").first();
  await expect(summary).toBeVisible();
  await expect(summary.locator(`[data-service='${serviceCode}']`), "service recommended by the prediagnostic").toBeVisible();
  await summary.locator(`a[href*='serviceCode=${serviceCode}']`).first().click();
  await expect(page).toHaveURL((url) => url.pathname === "/fr/besoin");
}

const requestStatus = async (sql: Sql, requestId: string) => (await sql`select status from public.service_requests where id=${requestId}::uuid`)[0]?.status as string;

/** Opens the folded panels around an element, outermost first, as a user would. */
async function openPanels(target: Locator) {
  await expect(target).toBeAttached();
  const panels = target.locator("xpath=ancestor::details");
  for (let index = 0; index < await panels.count(); index += 1) {
    const panel = panels.nth(index);
    if (!(await panel.evaluate((element) => (element as HTMLDetailsElement).open))) await panel.locator(":scope > summary").click();
  }
}

/** Sous-traitant qualification screen: declares how the work can be done (matching uses it). */
export async function declareInterventionModes(page: Page, organizationId: string) {
  await page.goto(`/fr/sous-traitant/qualification?organizationId=${organizationId}`);
  const form = page.locator("#intervention form");
  await openPanels(form);
  await form.locator("input[name=modes][value=ONSITE]").check();
  await form.locator("input[name=modes][value=REMOTE]").check();
  await form.locator("textarea[name=reason]").fill("Interventions proposées sur site et à distance.");
  await form.getByRole("button", { name: "Enregistrer les modalités" }).click();
  await expect(form.getByRole("status"), "intervention modes recorded").toContainText("C’est enregistré", { timeout: 30_000 });
}

/** Answers every missing quote question according to its type. */
async function answerQuoteQuestions(form: Locator) {
  await expect(form).toBeVisible();
  const mode = form.locator("#intervention-mode");
  if (!(await mode.inputValue())) await mode.selectOption("ONSITE");
  const controls = form.locator("[name^='answer:'], #complete-region");
  const checked = new Set<string>();
  for (let index = 0; index < await controls.count(); index += 1) {
    const control = controls.nth(index);
    if (!(await control.isVisible())) continue;
    const meta = await control.evaluate((element) => ({ tag: element.tagName, type: (element as HTMLInputElement).type, mode: element.getAttribute("inputmode"), name: element.getAttribute("name") ?? "" }));
    if (meta.type === "checkbox") { if (!checked.has(meta.name)) { await control.check(); checked.add(meta.name); } continue; }
    if (await control.inputValue()) continue;
    if (meta.tag === "SELECT") await control.selectOption({ index: 1 });
    else if (meta.type === "date") await control.fill(day(14));
    else if (meta.mode === "decimal") await control.fill("3");
    else await control.fill("Précision fournie par le client pour le test local.");
  }
}

/** Client request screen: missing quote information, readiness, matching, RFQ. */
export async function launchConsultation(input: { page: Page; sql: Sql; organizationId: string; requestId: string }) {
  const { page, sql, organizationId, requestId } = input;
  const url = `/fr/client/demandes/${requestId}?organizationId=${organizationId}`;
  await page.goto(url);
  const information = page.locator("form").filter({ has: page.locator("#intervention-mode") });
  const ready = page.getByRole("button", { name: "Valider les informations" });
  if ((await requestStatus(sql, requestId)) === "INFORMATION_REQUIRED") {
    // Missing information blocks the request: the validation button is not offered yet.
    await expect(ready, "request blocked while information is missing").toHaveCount(0);
    await answerQuoteQuestions(information);
    await information.getByRole("button").last().click();
    await expect(information.getByRole("status").last(), "information recorded").toContainText(/./u, { timeout: 30_000 });
    await page.goto(url);
  }
  await ready.click();
  await waitFor(async () => (await requestStatus(sql, requestId)) !== "DRAFT", "request marked ready");
  await page.goto(url);
  const panel = page.locator("input[name=targetPanelSize]");
  if (await panel.count()) await panel.fill("100");
  await page.getByRole("button", { name: /Rechercher des prestataires|Relancer la recherche/u }).click();
  await waitFor(async () => (await sql`select 1 from public.matching_runs where request_id=${requestId}::uuid`).length, "matching run recorded");
  const open = page.locator("form").filter({ has: page.locator("input[name=matchingRunId]") });
  if (!(await open.count())) await page.goto(url);
  await open.locator("input[name=deadlineLocal]").fill(`${day(7)}T17:00`);
  await open.getByRole("button").click();
  await waitFor(async () => (await sql`select 1 from public.rfqs where request_id=${requestId}::uuid`).length, "consultation opened");
  const [rfq] = await sql`select id::text from public.rfqs where request_id=${requestId}::uuid limit 1`;
  return rfq.id as string;
}

/** Sous-traitant screens: accept the consultation, write the quote, publish it. */
export async function answerWithQuote(input: { page: Page; sql: Sql; organizationId: string; rfqId: string; taxRuleVersionId: string; unitPrice: string; label: string }) {
  const { page, sql, organizationId, rfqId } = input;
  const [invitation] = await sql`select id::text from public.rfq_providers where rfq_id=${rfqId}::uuid and provider_organization_id=${organizationId}::uuid`;
  expect(invitation, "the qualified network sous-traitant is invited").toBeTruthy();
  await page.goto(`/fr/sous-traitant/consultations/${invitation.id}?organizationId=${organizationId}`);
  await page.locator("#invitation-decision").getByRole("button", { name: "Accepter", exact: true }).click();
  // The request page only decides; the quote has its own page.
  await page.getByRole("link", { name: "Préparer mon devis" }).click();
  await expect(page).toHaveURL(/\/sous-traitant\/devis\//u);
  const card = page.locator("main.provider-quote-editor");
  await expect(card.locator('[name="solution"]')).toBeVisible();
  // The quote form is a wizard: show every step so each field is filled on screen.
  await card.locator("section[hidden]").evaluateAll((steps) => steps.forEach((section) => section.removeAttribute("hidden")));
  // The form only offers VAT rules in force on the proposed start date. Each local run adds a
  // later rule window, so the start date follows the window of this run's rule.
  const [rule] = await sql`select greatest(effective_from, current_date+2)::text start_on from public.tax_rule_versions where id=${input.taxRuleVersionId}::uuid`;
  const startOn = rule.start_on as string;
  const validUntil = new Date(Math.max(Date.now() + 30 * 86_400_000, Date.parse(startOn) + 86_400_000)).toISOString().slice(0, 16);
  const fields = {
    solution: input.label, deliverables: "Rapport d’intervention", warranty: "Garantie de test uniquement",
    correctionTerms: "Corrections de test incluses", paymentTerms: "Paiement direct à réception",
    proposedStartDate: startOn, durationDays: "10", validUntil,
    lineLabel: "Forfait d’intervention", quantity: "1", unitPrice: input.unitPrice, changeReason: "Première version du devis",
  };
  for (const [name, value] of Object.entries(fields)) await card.locator(`[name="${name}"]`).fill(value);
  await card.locator('[name="unitCode"]').selectOption("FORFAIT");
  await card.locator('[name="taxRuleVersionId"]').selectOption(input.taxRuleVersionId);
  await card.locator("nav button").last().click();
  await card.getByRole("button", { name: "Enregistrer le devis" }).click();
  await card.locator('a[href*="/apercu?"]').click();
  const preview = page.locator("main.provider-quote-preview");
  const publication = preview.locator("form").filter({ has: page.locator('[name="registeredAddress"]') });
  const address = publication.locator('[name="registeredAddress"]');
  await expect(address).toBeEnabled();
  if (await address.isEditable() && !(await address.inputValue())) await address.fill("Adresse de test local — non officielle");
  await publication.locator('[name="confirmed"]').check();
  await preview.getByRole("button", { name: "Soumettre ce devis" }).click();
  const submitted = async () => (await sql`select q.id::text, q.current_version_id::text from public.quotes q where q.rfq_provider_id=${invitation.id}::uuid and q.status='SUBMITTED'`)[0];
  await waitFor(submitted, "quote submitted");
  return await submitted() as { id: string; current_version_id: string };
}

/** Client screens: compare the quotes, choose one with its reason, generate the contract. */
export async function chooseQuoteAndContract(input: { page: Page; sql: Sql; organizationId: string; requestId: string; quoteId: string; reason: string; templateVersionId: string }) {
  const { page, sql, organizationId, requestId } = input;
  const offers = `/fr/client/demandes/${requestId}/offres?organizationId=${organizationId}`;
  await page.goto(offers);
  await page.getByRole("button", { name: /Générer la comparaison|Actualiser la comparaison/u }).click();
  await waitFor(async () => (await sql`select 1 from public.quote_comparison_snapshots where client_organization_id=${organizationId}::uuid and rfq_id in (select id from public.rfqs where request_id=${requestId}::uuid)`).length, "comparison frozen");
  await page.waitForLoadState("load");
  await page.waitForTimeout(1_500);
  const choice = page.locator("form").filter({ has: page.locator(`input[name="quoteId"][value="${input.quoteId}"]`) }).filter({ has: page.locator("[name=selectionReason]") });
  await expect.poll(async () => { if (await choice.count()) return true; await page.goto(offers).catch(() => undefined); return false; }, { timeout: 45_000, intervals: [3_000] }).toBe(true);
  await choice.locator("[name=selectionReason]").fill(input.reason);
  await choice.locator("[name=confirmSelection]").check();
  await choice.getByRole("button").click();
  await waitFor(async () => (await sql`select 1 from public.quotes where id=${input.quoteId}::uuid and status='SELECTED'`).length, "quote selected");
  await page.goto(`/fr/client/demandes/${requestId}?organizationId=${organizationId}`);
  const generate = page.locator("form").filter({ has: page.locator("input[name=requestRowVersion]") }).filter({ has: page.locator("textarea[name=reason]") });
  if (!(await generate.count())) await page.goto(offers);
  const template = generate.locator("select[name=templateVersionId]");
  if (await template.count()) await template.selectOption(input.templateVersionId);
  await generate.locator("textarea[name=reason]").fill("Contrat généré à partir du devis retenu (test local).");
  await generate.getByRole("button").click();
  const contract = async () => (await sql`select c.id::text "contractId", v.id::text "contractVersionId", v.content_hash "contractHash", c.provider_organization_id::text "providerOrganizationId"
    from public.contracts c join public.contract_versions v on v.contract_id=c.id and v.version=c.current_version
    join public.quotes q on q.id=${input.quoteId}::uuid and q.current_version_id=v.selected_quote_version_id
    where c.client_organization_id=${organizationId}::uuid`)[0];
  await waitFor(contract, "contract drafted from the selected quote");
  return await contract() as { contractId: string; contractVersionId: string; contractHash: string; providerOrganizationId: string };
}

/** Client contract screen: create the mission from the signed contract. */
export async function createMission(input: { page: Page; sql: Sql; organizationId: string; contractId: string }) {
  const { page, sql, organizationId, contractId } = input;
  await page.goto(`/fr/client/contrats?organizationId=${organizationId}`);
  const form = page.locator("form").filter({ has: page.locator(`input[name="contractId"][value="${contractId}"]`) }).filter({ has: page.locator("input[name=templateHash]") });
  await openPanels(form);
  // The sous-traitant is preselected as responsible for each deliverable: the client keeps it.
  for (const criterion of await form.locator("input[type=checkbox]").all()) await criterion.check();
  await fillRequired(form);
  await form.getByRole("button").last().click();
  const mission = async () => (await sql`select id::text from public.missions where contract_id=${contractId}::uuid`)[0];
  await waitFor(mission, "mission created by the client");
  return (await mission() as { id: string }).id;
}

/** Sous-traitant mission screen: deliverable and proof file. */
export async function submitDelivery(input: { page: Page; sql: Sql; organizationId: string; missionId: string; label: string }) {
  const { page, sql, organizationId, missionId } = input;
  await page.goto(`/fr/sous-traitant/missions/${missionId}?organizationId=${organizationId}`);
  const [deliverable] = await sql`select id::text from public.deliverables where mission_id=${missionId}::uuid order by deliverable_key limit 1`;
  const form = page.locator("form").filter({ has: page.locator(`input[name="deliverableId"][value="${deliverable.id}"]`) });
  await openPanels(form);
  await form.getByLabel("Description du livrable").fill(input.label);
  await form.getByLabel(/Fichier de preuve/u).setInputFiles({ name: "preuve-livraison.pdf", mimeType: "application/pdf", buffer: localFixturePdf(["SYNTHETIC LOCAL DELIVERY", `Mission ${missionId}`]) as Buffer });
  await form.getByLabel("Note de preuve").fill("Preuve de livraison du test local");
  await form.getByRole("button", { name: "Soumettre le livrable" }).click();
  const proof = async () => (await sql`select p.id::text, p.evidence_hash from public.delivery_proofs p join public.delivery_versions v on v.id=p.delivery_version_id where v.deliverable_id=${deliverable.id}::uuid and p.storage_path is not null order by p.created_at desc limit 1`)[0];
  await waitFor(proof, "delivery and proof recorded");
  return { deliverableId: deliverable.id as string, proof: await proof() as { id: string; evidence_hash: string } };
}

/** Sous-traitant: checklist item backed by the clean proof, then the milestone sent to the client. */
export async function submitMilestone(input: { page: Page; sql: Sql; organizationId: string; missionId: string; proofId: string }) {
  const { page, sql, organizationId, missionId } = input;
  const url = `/fr/sous-traitant/missions/${missionId}?organizationId=${organizationId}`;
  await page.goto(url);
  const [item] = await sql`select id::text from public.mission_checklist_items where mission_id=${missionId}::uuid and status='PENDING' order by item_key limit 1`;
  if (item) {
    const check = page.locator("form").filter({ has: page.locator(`input[name="itemId"][value="${item.id}"]`) });
    await openPanels(check);
    if (await check.locator("select[name=proofId]").count()) await check.locator("select[name=proofId]").selectOption(input.proofId);
    await check.getByRole("button").click();
    await waitFor(async () => (await sql`select 1 from public.mission_checklist_items where id=${item.id}::uuid and status<>'PENDING'`).length, "checklist item completed");
    await page.goto(url);
  }
  const button = page.getByRole("button", { name: "Soumettre le jalon au client" }).first();
  await openPanels(button);
  await button.click();
  await waitFor(async () => (await sql`select 1 from public.mission_milestones where mission_id=${missionId}::uuid and status='SUBMITTED'`).length, "milestone submitted");
}

/** Client mission screen: accept the deliverable, then the milestone. */
export async function acceptDelivery(input: { page: Page; sql: Sql; organizationId: string; missionId: string; deliverableId: string }) {
  const { page, sql, organizationId, missionId, deliverableId } = input;
  const url = `/fr/client/missions/${missionId}?organizationId=${organizationId}`;
  const open = async () => { await page.goto(url); await page.locator("details.client-ops > summary").first().click(); };
  await open();
  const delivery = page.locator("form").filter({ has: page.locator(`input[name="deliverableId"][value="${deliverableId}"]`) });
  await delivery.getByLabel(/Commentaire/u).first().fill("Preuve saine et critères conformes.");
  await delivery.getByRole("button", { name: "Décider le livrable" }).click();
  await waitFor(async () => (await sql`select 1 from public.deliverables where id=${deliverableId}::uuid and status='ACCEPTED'`).length, "deliverable accepted");
  await open();
  const [milestone] = await sql`select id::text from public.mission_milestones where mission_id=${missionId}::uuid and status='SUBMITTED' limit 1`;
  if (!milestone) return;
  const decision = page.locator("form").filter({ has: page.locator(`input[name="milestoneId"][value="${milestone.id}"]`) });
  await decision.getByLabel("Motif de la décision").fill("Jalon vérifié et accepté.");
  await decision.getByRole("button", { name: "Accepter le jalon" }).click();
  await waitFor(async () => (await sql`select 1 from public.mission_milestones where id=${milestone.id}::uuid and status='ACCEPTED'`).length, "milestone accepted");
}

type RpcActor = { client: { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> } };

async function openAncestors(target: Locator) {
  const ancestors = target.locator("xpath=ancestor::details");
  for (let index = 0; index < await ancestors.count(); index += 1) {
    const details = ancestors.nth(index);
    if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) await details.locator(":scope > summary").click();
  }
}

/** Admin screen: lifts the entry restrictions of a new sous-traitant, one human decision per restriction. */
export async function liftRestrictionsOnScreen(input: { page: Page; sql: Sql; organizationId: string; evidenceReference: string }) {
  const { page, sql, organizationId, evidenceReference } = input;
  for (const [type, column] of [["FINANCIAL", "financial_status"], ["QUALITY", "quality_status"]] as const) {
    await page.goto(`/fr/administration/providers?organizationId=${organizationId}`);
    const form = page.locator('section[aria-labelledby="restrictions-heading"] form')
      .filter({ has: page.locator(`input[name="organizationId"][value="${organizationId}"]`) })
      .filter({ has: page.locator("select[name=restrictionType]") });
    await expect(form, "restriction form").toHaveCount(1);
    await openAncestors(form);
    await form.locator("select[name=action]").selectOption("LIFTED");
    await form.locator("select[name=restrictionType]").selectOption(type);
    await form.locator("[name=ruleVersion]").fill("LOCAL-REVIEW-V1");
    await form.locator("[name=evidenceRefs]").fill(evidenceReference);
    await form.locator("[name=reason]").fill("Levée humaine de la revue d’entrée après examen du dossier de test local.");
    await form.getByRole("button", { name: "Enregistrer la décision" }).click();
    await waitFor(async () => (await sql`select to_jsonb(p)->>${column} status from public.provider_match_profiles p where p.provider_organization_id=${organizationId}::uuid`)[0]?.status === "OK", `${type} restriction lifted`);
  }
}

/** Admin screen: one administrator proposes a contract template with its dispute rule, another approves it. */
export async function publishTemplateOnScreen(input: { authorPage: Page; reviewerPage: Page; sql: Sql; libraryId: string; serviceId: string; validFrom: string; validUntil: string }) {
  const { authorPage, reviewerPage, sql } = input;
  const code = `LOCAL_TEMPLATE_${randomUUID().replaceAll("-", "").toUpperCase()}`;
  await authorPage.goto("/fr/administration/politiques-contrats");
  const form = authorPage.locator("form").filter({ has: authorPage.locator("select[name=kind]") });
  await openAncestors(form);
  await form.locator("select[name=libraryId]").selectOption(input.libraryId);
  await form.locator("select[name=serviceId]").selectOption(input.serviceId);
  const values = {
    code, version: "1", countryCode: "MA", titleFr: "Politique synthétique de recette uniquement", titleAr: "سياسة اصطناعية للاختبار فقط",
    approvalReference: "LOCAL-SYNTHETIC-TEST-NOT-LEGAL-APPROVAL", validFrom: input.validFrom, validUntil: input.validUntil,
    clausesFr: "TEXTE SYNTHÉTIQUE DE RECETTE LOCALE UNIQUEMENT. Aucune approbation juridique réelle.",
    clausesAr: "نص اصطناعي للاختبار المحلي فقط. لا موافقة قانونية حقيقية.",
    disputeVersion: "LOCAL-TEST", responseHours: "48", urgentResponseHours: "8", correctionBusinessDays: "3", reviewBusinessDays: "5", appealHours: "72",
  };
  for (const [name, value] of Object.entries(values)) await form.locator(`[name=${name}]`).fill(value);
  await form.getByRole("button", { name: "Proposer pour approbation indépendante" }).click();
  const proposed = async () => (await sql`select id::text from public.contract_policy_versions_v1 where code=${code}`)[0]?.id as string | undefined;
  await waitFor(proposed, "template proposed on screen");
  const id = (await proposed())!;

  await reviewerPage.goto("/fr/administration/politiques-contrats");
  const decision = reviewerPage.locator("form").filter({ has: reviewerPage.locator(`input[name="policyId"][value="${id}"]`) });
  await decision.getByLabel("Motif de décision").fill("Contre-revue synthétique de recette locale, aucune approbation réelle.");
  await decision.locator("[name=reviewConfirmed]").check();
  await decision.getByRole("button", { name: "Approuver cette version" }).click();
  await waitFor(async () => (await sql`select 1 from public.contract_policy_decisions_v1 where policy_version_id=${id}::uuid and decision='APPROVE'`).length, "template approved on screen");
  return id;
}

/**
 * Background setting: a commission policy, proposed by one administrator and approved by another.
 * Dates are Casablanca dates.
 */
export async function publishCommissionPolicy(input: { author: RpcActor; reviewer: RpcActor; libraryId: string; serviceId: string; validFrom: string; validUntil: string }) {
  const payload = {
    kind: "COMMISSION", code: `LOCAL_COMMISSION_${randomUUID().replaceAll("-", "").toUpperCase()}`, version: 1, library_id: input.libraryId, service_id: input.serviceId, country_code: "MA",
    title_fr: "Politique synthétique de recette uniquement", title_ar: "سياسة اصطناعية للاختبار فقط", valid_from: input.validFrom, valid_until: input.validUntil, approval_reference: "LOCAL-SYNTHETIC-TEST-NOT-LEGAL-APPROVAL",
    currency: "MAD", basis_points: 750, basis_code: "CONFIRMED_CLIENT_RECEIPT_AMOUNT",
  };
  const proposed = await input.author.client.rpc("create_contract_policy_version_v1", { p_payload: payload, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  expect(proposed.error, "commission proposal").toBeNull();
  const id = (proposed.data as { policy_version_id: string }).policy_version_id;
  const decided = await input.reviewer.client.rpc("decide_contract_policy_version_v1", { p_policy_version_id: id, p_approve: true, p_reason: "Contre-revue synthétique de recette locale, aucune approbation réelle.", p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  expect(decided.error, "commission approval").toBeNull();
  return id;
}

async function firstChoice(select: Locator) {
  const value = await select.evaluate((element) => Array.from((element as HTMLSelectElement).options).find((option) => option.value && !option.disabled)?.value ?? "");
  await select.selectOption(value);
}

const caseStatus = async (sql: Sql, caseId: string) => (await sql`select status from public.dispute_cases where id=${caseId}::uuid`)[0]?.status as string | undefined;

/** Client screen: opens a dispute on a delivered mission. */
export async function openDispute(input: { page: Page; sql: Sql; organizationId: string; missionId: string }) {
  const { page, sql, organizationId, missionId } = input;
  await page.goto(`/fr/client/litiges/nouveau?organizationId=${organizationId}`);
  const form = page.locator("form").filter({ has: page.locator("select[name=missionId]") }).first();
  await form.locator("select[name=missionId]").selectOption(missionId);
  await firstChoice(form.locator("select[name=obligationKey]"));
  await form.locator("textarea[name=description]").fill("La sauvegarde n'a pas pu être restaurée lors de notre essai (test local).");
  await form.locator("textarea[name=evidenceStatement]").fill("Constat de l'essai de restauration, joint à notre dossier (test local).");
  await form.locator("input[name=documentId]").first().check();
  await form.locator("input[name=confirmDocumentSharing]").check();
  await form.locator("button").last().click();
  const opened = async () => (await sql`select id::text from public.dispute_cases where mission_id=${missionId}::uuid`)[0];
  await waitFor(async () => Boolean(await opened()), "dispute opened");
  return (await opened())!.id as string;
}

/** Provider screen: answers the dispute. */
export async function respondToDispute(input: { page: Page; sql: Sql; organizationId: string; caseId: string }) {
  const { page, sql, organizationId, caseId } = input;
  await page.goto(`/fr/sous-traitant/litiges/${caseId}?organizationId=${organizationId}`);
  const form = page.locator("form").filter({ has: page.locator("select[name=responseType]") }).first();
  await openPanels(form);
  await form.locator("select[name=responseType]").selectOption("CONTEST");
  for (const area of await form.locator("textarea").all()) await area.fill("La restauration a été vérifiée avec le client le jour de la livraison (test local).");
  for (const name of ["documentId", "deliveryProofId"]) if (await form.locator(`input[name=${name}]`).count()) { await form.locator(`input[name=${name}]`).first().check(); break; }
  const sharing = form.locator("input[name=confirmDocumentSharing]");
  if (await sharing.count()) await sharing.check();
  await form.locator("button").last().click();
  await waitFor(async () => (await caseStatus(sql, caseId)) === "MEDIATION_REVIEW", "dispute in mediation");
}

/** Administrator screen: independent decision, with the evidence he relied on. */
export async function decideDispute(input: { page: Page; sql: Sql; caseId: string; outcome: string }) {
  const { page, sql, caseId, outcome } = input;
  await page.goto(`/fr/administration/litiges/${caseId}/decision`);
  const form = page.locator("form").filter({ has: page.locator("select[name=outcome]") }).first();
  await openPanels(form);
  await form.locator("select[name=outcome]").selectOption(outcome);
  for (const box of await form.locator("input[name=evidenceIds]").all()) await box.check();
  await form.locator("textarea[name=reason]").fill("Les deux constats montrent un réglage à reprendre, sans manquement grave (test local).");
  for (const box of await form.locator("input[type=checkbox][required]:not(:checked)").all()) await box.check();
  await form.locator("button").last().click();
  await waitFor(async () => (await caseStatus(sql, caseId)) === "DECIDED", "dispute decided");
}

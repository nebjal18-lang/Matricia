// Global franchise cycle on the local Docker Supabase only (run through
// `node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle`, port 5190).
// UI wherever the screen exists; governed RPCs with the actor's own session
// otherwise; direct SQL only to prepare/clean fixtures (platform roles, cleanup).
// Steps the product cannot perform are recorded as annotations, never simulated.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect as baseExpect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import postgres from "postgres";
// @ts-expect-error JavaScript helper shared with the other local runners.
import { totp } from "../../scripts/p05-e2e/totp.mjs";
// @ts-expect-error JavaScript helper shared with the provider qualification runners.
import { localFixturePdf } from "./helpers/local-fixture-pdf.mjs";
// @ts-expect-error untyped local E2E helper module
import { activateClient, commerceFixture, ensureServiceTaxRule, prepareProviderQualification } from "./helpers/franchise-commerce-chain.mjs";
// @ts-expect-error untyped local E2E helper module
import { archiveLinkedLocalContractPdfs, clearLinkedLocalArtifacts, clearLinkedLocalDeliveryFiles, completeLinkedLocalMockSignature, createLinkedLocalSignaturePolicy, disableLinkedLocalSignaturePolicies, publishLinkedLocalChecklist, publishLinkedLocalFiscalMapping } from "./helpers/linked-commercial-commands.mjs";
import { bannerMs, filmMode, installFilm, setBanner } from "./helpers/film";
import { acceptDelivery, answerWithQuote, chooseQuoteAndContract, createMission, declareInterventionModes, launchConsultation, requestFromFreeText, saveGuidedPrediagnostic, liftRestrictionsOnScreen, publishCommissionPolicy, publishTemplateOnScreen, openDispute, respondToDispute, decideDispute, submitDelivery, submitMilestone } from "./helpers/cycle-ui";
import { turnPagesUntil } from "./helpers/paged-list";

// `next dev` can take well over the 5 s default to repaint a screen it has to recompile.
const expect = baseExpect.configure({ timeout: 90_000 });

const requireFromWeb = createRequire(resolve(process.cwd(), "apps/web/package.json"));
// The Supabase SDKs live in the web workspace; tests/e2e has no own type root for them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sdk = (...args: any[]) => any;
const { createClient } = requireFromWeb("@supabase/supabase-js") as { createClient: Sdk };
const { createServerClient } = requireFromWeb("@supabase/ssr") as { createServerClient: Sdk };
type CookieChange = { name: string; value: string; options?: { maxAge?: number } };

const env = {
  baseUrl: process.env.E2E_BASE_URL ?? "",
  supabaseUrl: process.env.FULL_CYCLE_SUPABASE_URL ?? "",
  publishableKey: process.env.FULL_CYCLE_PUBLISHABLE_KEY ?? "",
  serviceRoleKey: process.env.FULL_CYCLE_SERVICE_ROLE_KEY ?? "",
  databaseUrl: process.env.FULL_CYCLE_DATABASE_URL ?? "",
  appKey: process.env.FULL_CYCLE_APP_ENCRYPTION_KEY ?? "",
  webhookSecret: process.env.FULL_CYCLE_INTERNAL_WEBHOOK_SECRET ?? "",
  publicOrigin: process.env.FULL_CYCLE_PUBLIC_ORIGIN ?? "",
};
// Opt-in real Resend delivery (runner: FULL_CYCLE_REAL_EMAIL=1); DEMO otherwise.
const realEmail = process.env.FULL_CYCLE_REAL_EMAIL === "1";
const local = (value: string, port: string) => { try { const url = new URL(value); return ["localhost", "127.0.0.1"].includes(url.hostname) && url.port === port; } catch { return false; } };
const configured = local(env.baseUrl, "5190") && local(env.supabaseUrl, "54321") && local(env.databaseUrl, "54322") && Boolean(env.serviceRoleKey && env.publishableKey && env.appKey);
test.skip(!configured, "local Docker runner only: node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle");

const run = /^[0-9a-f]{10}$/u.test(process.env.FULL_CYCLE_RUN_ID ?? "") ? process.env.FULL_CYCLE_RUN_ID! : randomBytes(5).toString("hex");
const mailSink = "http://127.0.0.1:54324";
const email = (role: string) => `ffc-${role}-${run}@example.invalid`;
// Network invitees use the address chosen by the product owner, sub-addressed per run
// so the test stays replayable. In DEMO mode nothing is sent; in real mode the runner
// allowlists exactly these sub-addresses (and the candidate's) for Resend.
const inviteeMailbox = (process.env.FULL_CYCLE_INVITEE_EMAIL ?? "nebjal18@gmail.com").toLowerCase();
const invitee = (role: string) => { const [local, domain] = inviteeMailbox.split("@"); return `${local}+ffc-${run}-${role}@${domain}`; };
const regions = ["DAKHLA_OUED_ED_DAHAB", "LAAYOUNE_SAKIA_EL_HAMRA", "GUELMIM_OUED_NOUN", "SOUSS_MASSA", "DRAA_TAFILALET", "MARRAKECH_SAFI", "CASABLANCA_SETTAT", "BENI_MELLAL_KHENIFRA", "RABAT_SALE_KENITRA", "FES_MEKNES", "ORIENTAL", "TANGER_TETOUAN_AL_HOCEIMA"];
const ice = () => String(100_000_000_000_000 + Number.parseInt(randomBytes(6).toString("hex"), 16) % 899_999_999_999_999);
const gaps: string[] = [];
const recordGap = (text: string) => { gaps.push(text); test.info().annotations.push({ type: "manque-produit", description: text }); };

type Sql = ReturnType<typeof postgres>;
let sql: Sql;
const createdUsers: string[] = [];
const grantedRoles: string[] = [];
let franchiseId: string | null = null;

async function mailboxOtp(request: APIRequestContext, address: string): Promise<string | null> {
  const response = await request.get(`${mailSink}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
  if (!response.ok()) return null;
  const body = await response.json() as { messages?: Array<{ ID: string; Created: string; To?: Array<{ Address: string }> }> };
  const rows = (body.messages ?? []).filter((row) => (row.To ?? []).some((to) => to.Address.toLowerCase() === address)).sort((a, b) => Date.parse(b.Created) - Date.parse(a.Created));
  for (const row of rows) {
    if (!/^[a-zA-Z0-9_.-]+$/u.test(row.ID)) continue;
    const message = await request.get(`${mailSink}/api/v1/message/${encodeURIComponent(row.ID)}`);
    if (!message.ok()) continue;
    const value = await message.json() as { Text?: string; HTML?: string };
    const text = (value.Text ?? value.HTML ?? "").replace(/https?:\/\/[^\s"<>]+/gu, "");
    const match = /(?<![A-Za-z0-9])([0-9]{6,8})(?![A-Za-z0-9])/u.exec(text);
    if (match) return match[1]!;
  }
  return null;
}

/** Real registration: Supabase Auth sends the OTP e-mail to the local Mailpit box. */
async function registerViaUi(page: Page, address: string) {
  const digest = createHash("sha256").update(address).digest();
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `127.${digest[0]}.${digest[1]}.${digest[2]}` });
  await page.goto(`/fr/inscription?next=${encodeURIComponent("/fr/organisation")}`);
  await page.locator("main input[type=checkbox]").first().check();
  await page.locator("main input[name=email]").fill(address);
  await page.locator("main form").filter({ has: page.locator("input[name=email]") }).getByRole("button", { name: /./ }).last().click();
  await expect(page.locator("input[name=otp]")).toBeAttached();
  let code: string | null = null;
  await expect.poll(async () => Boolean(code = await mailboxOtp(page.request, address)), { message: `OTP e-mail for ${address} in Mailpit`, timeout: 30_000 }).toBe(true);
  await page.locator(".public-otp-boxes input").first().fill(code!);
  await page.locator("main form").filter({ has: page.locator("input[name=otp]") }).locator("button[type=submit]").click();
  await page.waitForURL((url) => !url.pathname.endsWith("/inscription"), { timeout: 30_000 });
  const [user] = await sql`select id::text from auth.users where email=${address} and email_confirmed_at is not null`;
  expect(user, "confirmed account").toBeTruthy();
  createdUsers.push(user!.id);
  return user!.id as string;
}

async function createOrganizationViaUi(page: Page, name: string, role: "CLIENT_OWNER" | "PROVIDER_OWNER" | "FRANCHISE_OWNER", path?: string) {
  await page.goto(path ?? `/fr/organisation${role === "PROVIDER_OWNER" ? "?role=fournisseur" : role === "FRANCHISE_OWNER" ? "?role=franchise" : ""}`);
  const form = page.locator("form").filter({ has: page.locator("input[name=legalName]") }).first();
  await form.locator("input[name=legalName]").fill(`${name} SARL`);
  await form.locator("input[name=displayName]").fill(name);
  await form.locator("input[name=ice]").fill(ice());
  const select = form.locator("select[name=ownerRole]");
  if (await select.count()) await select.selectOption(role);
  await form.locator("button[type=submit]").click();
  await expect.poll(async () => (await sql`select o.id::text from public.organizations o where o.display_name=${name}`).length, { timeout: 30_000 }).toBe(1);
  const [row] = await sql`select o.id::text, o.status from public.organizations o where o.display_name=${name}`;
  return row!.id as string;
}

/** Native GoTrue TOTP enrolment with the actor's own browser session (AAL2). */
async function elevateBrowserSession(context: BrowserContext) {
  const jar = new Map((await context.cookies(env.baseUrl)).map((cookie) => [cookie.name, { name: cookie.name, value: cookie.value }]));
  const removed = new Set<string>();
  const client = createServerClient(env.supabaseUrl, env.publishableKey, {
    cookies: { getAll: () => [...jar.values()], setAll: (changes: CookieChange[]) => { for (const change of changes) { if (!change.value || change.options?.maxAge === 0) { jar.delete(change.name); removed.add(change.name); } else jar.set(change.name, { name: change.name, value: change.value }); } } },
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: true },
  });
  const enrolled = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: `ffc-${randomUUID()}` });
  expect(enrolled.error, "TOTP enrolment").toBeNull();
  let verified = false;
  for (const offset of [0, -30_000, 30_000]) {
    const result = await client.auth.mfa.challengeAndVerify({ factorId: enrolled.data!.id, code: totp(enrolled.data!.totp.secret, Date.now() + offset) });
    if (!result.error) { verified = true; break; }
  }
  expect(verified, "TOTP verification").toBe(true);
  expect((await client.auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel).toBe("aal2");
  for (const name of removed) await context.clearCookies({ name });
  await context.addCookies([...jar.values()].map(({ name, value }) => ({ name, value, url: env.baseUrl, sameSite: "Lax" as const })));
}

/** Central administrators are fixtures: the platform role is granted by SQL, authentication stays native. */
async function adminContext(browser: import("@playwright/test").Browser, label: string) {
  const service = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const created = await service.auth.admin.createUser({ email: email(label), email_confirm: true, app_metadata: { p05_e2e_fixture: true } });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  createdUsers.push(userId);
  await sql`insert into public.platform_user_roles(user_id,role_code)values(${userId}::uuid,'MATRICIA_ADMIN')`;
  grantedRoles.push(userId);
  const link = await service.auth.admin.generateLink({ type: "magiclink", email: email(label) });
  const jar = new Map<string, { name: string; value: string }>();
  const client = createServerClient(env.supabaseUrl, env.publishableKey, {
    cookies: { getAll: () => [...jar.values()], setAll: (changes: CookieChange[]) => { for (const change of changes) { if (!change.value) jar.delete(change.name); else jar.set(change.name, { name: change.name, value: change.value }); } } },
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: true },
  });
  expect((await client.auth.verifyOtp({ token_hash: link.data.properties!.hashed_token, type: "magiclink" })).error).toBeNull();
  const context = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
  await context.addCookies([...jar.values()].map(({ name, value }) => ({ name, value, url: env.baseUrl, sameSite: "Lax" as const })));
  await elevateBrowserSession(context);
  return { context, userId };
}

async function prepareSignatureViaScreens({ clientPage, providerPage, sql: database, contractId, clientUserId, providerUserId }: { clientPage: Page; providerPage: Page; sql: typeof sql; contractId: string; clientUserId: string; providerUserId: string }) {
  const path = `/fr/signatures/contrat/${contractId}`;
  const evidence = { name: "pouvoir-test-local.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% pouvoir de signature, test local\n%%EOF\n") };
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  await clientPage.goto(path);
  await clientPage.getByRole("button", { name: "Créer le dossier de signature" }).click();
  await expect(clientPage.getByText("Dossier de signature créé.")).toBeVisible({ timeout: 90_000 });
  for (const [side, userId] of [["CLIENT", clientUserId], ["PROVIDER", providerUserId]] as const) {
    const form = clientPage.locator("form").filter({ has: clientPage.locator(`input[name="side"][value="${side}"]`) });
    await form.locator("select[name=signerUserId]").selectOption(userId);
    await form.getByRole("button", { name: "Ajouter ce signataire" }).click();
    await expect(form).toHaveCount(0, { timeout: 30_000 });
  }
  for (const page of [clientPage, providerPage]) {
    await page.goto(path);
    const form = page.locator("form").filter({ has: page.locator("input[name=evidence]") });
    await expect(form, "each party records only its own signer's authority").toHaveCount(1);
    await form.locator("[name=validFrom]").fill(day(-1));
    await form.locator("[name=validUntil]").fill(day(30));
    await form.locator("[name=evidence]").setInputFiles(evidence);
    await form.getByRole("button", { name: "Enregistrer le pouvoir" }).click();
    await expect(form).toHaveCount(0, { timeout: 60_000 });
  }
  await clientPage.goto(path);
  await clientPage.getByRole("link", { name: "Envoyer à la signature" }).click();
  const card = clientPage.locator(`#contrat-${contractId}`);
  await card.locator("form").filter({ has: clientPage.locator(`input[name="contractId"][value="${contractId}"]`) }).getByRole("button").click();
  await expect.poll(async () => (await database`select status from public.contracts where id=${contractId}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("PENDING_SIGNATURE");
  const [envelope] = await database`select id::text envelope_id from public.signature_envelopes where contract_id=${contractId}::uuid and amendment_id is null order by envelope_version desc limit 1`;
  const signers = await database`select id::text from public.signature_signers where envelope_id=${envelope!.envelope_id}::uuid order by signing_order`;
  return { envelope: { envelope_id: envelope!.envelope_id as string }, signers: signers.map((row) => row.id as string) };
}

async function sessionClient(context: BrowserContext) {
  const cookies = (await context.cookies(env.baseUrl)).map(({ name, value }) => ({ name, value }));
  return createServerClient(env.supabaseUrl, env.publishableKey, { cookies: { getAll: () => cookies, setAll: () => undefined }, auth: { autoRefreshToken: false, persistSession: true } });
}

async function applicationCard(page: Page, address: string) {
  await page.goto("/fr/administration/candidatures-franchise?fixtures=1");
  const card = page.locator("li.admin-franchise-card").filter({ hasText: address });
  await expect(card).toBeVisible({ timeout: 30_000 });
  return card;
}

async function auditAndOutbox(organizationId: string, since: Date) {
  const [row] = await sql`select (select count(*)::int from public.audit_events where organization_id=${organizationId}::uuid and occurred_at>=${since}) audits,
    (select count(*)::int from public.event_outbox where organization_id=${organizationId}::uuid and occurred_at>=${since}) events`;
  return row as { audits: number; events: number };
}

type Actor = { client: any; cookies: Map<string, { name: string; value: string }>; userId: string; organizationId: string | null; email: string };
type CommerceFixture = { resources: Record<string, any> };
const networkProviders: Array<{ context: BrowserContext; organizationId: string; userId: string; address: string; name: string }> = [];
const commerceFixtures: CommerceFixture[] = [];
type NetworkProvider = { context: BrowserContext; organizationId: string; userId: string; address: string; name: string };
type OnboardProvider = (input: { address: string; providerName: string; tag: string; activity: string; invitation: { id: string; status: string } | null }) => Promise<NetworkProvider>;
type Catalog = Record<string, string>;

/** Native session client bound to the actor's own browser cookies (TOTP elevation stays in its jar). */
async function actorFor(context: BrowserContext, organizationId: string | null, address: string): Promise<Actor> {
  const jar = new Map((await context.cookies(env.baseUrl)).map(({ name, value }) => [name, { name, value }]));
  const client = createServerClient(env.supabaseUrl, env.publishableKey, {
    cookies: { getAll: () => [...jar.values()], setAll: (changes: CookieChange[]) => { for (const change of changes) { if (!change.value || change.options?.maxAge === 0) jar.delete(change.name); else jar.set(change.name, { name: change.name, value: change.value }); } } },
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: true },
  });
  const user = await client.auth.getUser();
  expect(user.error).toBeNull();
  return { client, cookies: jar, userId: user.data.user!.id as string, organizationId, email: address };
}

async function acceptNetworkInvitation(page: Page, invitationId: string, organizationId: string, prospect: "PROVIDER" | "CLIENT") {
  const token = createHmac("sha256", env.appKey).update(`matricia.franchise.network.invitation.v1:${invitationId}`).digest("base64url");
  await page.goto(`/fr/rejoindre-reseau?${new URLSearchParams({ invitationId, token })}`);
  await page.getByRole("button", { name: "Ouvrir mon invitation" }).click();
  const accept = page.locator("form").filter({ has: page.locator("select[name=organizationId]") }).first();
  await accept.locator("select[name=organizationId]").selectOption(organizationId);
  await accept.locator("input[name=confirmed]").check();
  await accept.getByRole("button", { name: "Enregistrer mon organisation" }).click();
  await expect.poll(async () => (await sql`select status from public.franchise_network_invitations where id=${invitationId}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("REGISTERED");
  const [referral] = await sql`select r.target_organization_id::text, r.prospect_type, r.source_franchise_id::text from public.franchise_network_referrals r where r.invitation_id=${invitationId}::uuid`;
  expect(referral).toMatchObject({ target_organization_id: organizationId, prospect_type: prospect, source_franchise_id: franchiseId });
}

async function commerceSteps({ browser, adminA, adminB, candidateContext, invited, onboardProvider }: { onboardProvider: OnboardProvider; browser: import("@playwright/test").Browser; adminA: { context: BrowserContext; userId: string }; adminB: { context: BrowserContext; userId: string }; candidateContext: BrowserContext; invited: { CLIENT: readonly string[] } }) {
  const provider = networkProviders[0];
  expect(networkProviders.length, "network sous-traitants from step 10").toBe(3);
  const service = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const regionCode = "CASABLANCA_SETTAT";
  const reviewerA = await actorFor(adminA.context, null, email("admin-a"));
  const reviewerB = await actorFor(adminB.context, null, email("admin-b"));
  const providerActors: Actor[] = [];
  for (const item of networkProviders) providerActors.push(await actorFor(item.context, item.organizationId, item.address));
  const providerActor = providerActors[0]!;
  let clientActor: Actor | null = null;
  let clientContext: BrowserContext | null = null;

  // Published service of a library, with its questionnaires.
  const loadCatalog = async (libraryCode: string, serviceCode: string) => (await sql`select s.id::text service, s.library_id::text library, s.current_published_version_id::text "serviceVersion", s.code, r.id::text release, rq.current_published_version_id::text "rfqQuestionnaire", pq.current_published_version_id::text "providerQuestionnaire", l.steward_organization_id::text steward
    from public.catalog_services s join public.catalog_libraries l on l.id=s.library_id
    join public.catalog_releases r on r.library_id=l.id and r.status='PUBLISHED'
    join public.questionnaires rq on rq.library_id=l.id and rq.code='RFQ_'||s.code and rq.current_published_version_id is not null
    join public.questionnaires pq on pq.library_id=l.id and pq.code='PROVIDER_'||l.code and pq.current_published_version_id is not null
    where l.code=${libraryCode} and s.status='PUBLISHED' and s.code=${serviceCode} limit 1`)[0] as unknown as Catalog | undefined;
  const catalog = await loadCatalog("IT", "IT-BACKUP");
  expect(catalog, "IT-BACKUP published with its questionnaires").toBeTruthy();

  const joinClient = async (address: string, name: string) => {
    const [invitation] = await sql`select id::text, status from public.franchise_network_invitations where lower(contact_email)=${address} and prospect_type='CLIENT'`;
    expect(invitation, "client invitation").toBeTruthy();
    const context = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const userId = await registerViaUi(page, address);
    const organizationId = await createOrganizationViaUi(page, name, "CLIENT_OWNER");
    expect((await sql`select status from public.organizations where id=${organizationId}::uuid`)[0]?.status).toBe("PENDING");
    await elevateBrowserSession(context);
    const actor = await actorFor(context, organizationId, address);
    expect(actor.userId).toBe(userId);
    const activated = await activateClient({ sql, service, actor, reviewerA, reviewerB, run });
    expect(activated).toMatchObject({ status: "ACTIVE", case_status: "VERIFIED" });
    if (invitation!.status !== "SENT") recordGap("Invité client ACTIVE, mais l'invitation reste QUEUED (aucune origine https) : /rejoindre-reseau ne peut pas l'accepter.");
    else await acceptNetworkInvitation(page, invitation!.id, organizationId, "CLIENT");
    await page.close();
    return { context, actor };
  };
  let clientA!: { context: BrowserContext; actor: Actor };
  await step("11. les deux clients invités créent leur compte, sont activés par la conformité et acceptent l'invitation", async () => {
    clientA = await joinClient(invited.CLIENT[0]!, `Client A ${run}`);
    const clientB = await joinClient(invited.CLIENT[1]!, `Client B ${run}`);
    clientContext = clientB.context;
    clientActor = clientB.actor;
  });

  const qualify = async (provider: NetworkProvider, providerActor: Actor, catalog: Catalog) => {
    const prepared = await prepareProviderQualification({ sql, provider: providerActor, serviceId: catalog!.service, questionnaireVersionId: catalog!.providerQuestionnaire, regionCode });
    expect(prepared.qualificationId, "qualification aggregate created by the service request").toBeTruthy();
    const self = await providerActor.client.rpc("decide_provider_qualification", { p_qualification_id: prepared.qualificationId, p_status: "APPROVED", p_questionnaire_session_id: prepared.sessionId, p_score_basis_points: 8000, p_mandatory_checks: [], p_blocking_conditions: [], p_rationale: "Auto-qualification interdite", p_rule_version: "FFC-LOCAL", p_expires_at: null, p_expected_row_version: 1, p_idempotency_key: randomUUID() });
    expect(self.error?.code, "provider cannot qualify itself").toBe("42501");
    // Independent human decision in the admin providers screen, after reading the frozen answers.
    const page = await adminA.context.newPage();
    await page.goto(`/fr/administration/providers?organizationId=${provider!.organizationId}`);
    const form = page.locator("form").filter({ has: page.locator(`input[name="qualificationId"][value="${prepared.qualificationId}"]`) }).first();
    await expect(form, "qualification decision form").toHaveCount(1, { timeout: 30_000 });
    const ancestors = form.locator("xpath=ancestor::details");
    for (let index = 0; index < await ancestors.count(); index += 1) { const details = ancestors.nth(index); if (!(await details.evaluate((element) => (element as HTMLDetailsElement).open))) await details.locator(":scope > summary").click(); }
    await form.locator("[name=status]").selectOption("APPROVED");
    await form.getByRole("button", { name: "Charger les questionnaires soumis", exact: true }).click();
    const deposit = form.getByLabel("Dépôt à examiner");
    await expect(deposit).toBeEnabled({ timeout: 25_000 });
    await deposit.selectOption(prepared.sessionId);
    await expect(form.locator("[name=reviewedManifestHash]")).toHaveValue(/^[a-f0-9]{64}$/u);
    await form.locator("[name=scorePercent]").fill("80");
    await form.locator("[name=evidenceConfirmed]").check();
    await form.locator("[name=rationale]").fill("Revue indépendante des réponses de test local du sous-traitant et de ses pièces actuelles.");
    await form.getByRole("button").last().click();
    await expect.poll(async () => (await providerActor.client.rpc("explain_provider_service_eligibility", { p_provider_organization_id: provider!.organizationId, p_service_id: catalog!.service })).data?.qualification_status, { timeout: 30_000 }).toBe("APPROVED");
    // Second human decision, still on screen: the default FINANCIAL and QUALITY review restrictions.
    await liftRestrictionsOnScreen({ page, sql, organizationId: provider!.organizationId, evidenceReference: `Qualification approuvée ${prepared.qualificationId}` });
    await page.close();
    const modesPage = await provider!.context.newPage();
    modesPage.setDefaultTimeout(30_000);
    await declareInterventionModes(modesPage, provider!.organizationId);
    await modesPage.close();
    const eligibility = (await providerActor.client.rpc("explain_provider_service_eligibility", { p_provider_organization_id: provider!.organizationId, p_service_id: catalog!.service })).data as { eligible: boolean; reasons: string[] };
    expect(eligibility.reasons, "remaining eligibility blockers").toEqual([]);
    expect(eligibility.eligible).toBe(true);
  };
  await step(`12. les trois sous-traitants se qualifient sur le service ${catalog!.code} (questionnaire, revue humaine, capacité, modes)`, async () => {
    for (const [index, item] of networkProviders.entries()) await qualify(item, providerActors[index]!, catalog!);
  });

  const [candidate] = await sql`select f.operator_organization_id::text organization_id from public.franchises f where f.id=${franchiseId}::uuid`;
  const foreign = await actorFor(candidateContext, candidate!.organization_id as string, email("candidate"));
  const clientId = clientActor!.organizationId as string;
  let tax!: { taxRuleVersionId: string; reused: boolean };
  let policies!: { template: string; commission: string };
  /** Administrator settings of one service: contract template, commission rule, VAT mapping, checklist, signature policy. */
  const adminSettings = async (catalog: Catalog, buyer: Actor, actors: Actor[]) => {
    const fixture = commerceFixture({ sql, service, config: { baseUrl: env.baseUrl, supabaseUrl: env.supabaseUrl, publishableKey: env.publishableKey }, run, userIds: [reviewerA.userId, reviewerB.userId, ...actors.map((item) => item.userId)], organizationIds: [...actors.map((item) => item.organizationId), catalog.steward!], catalog: { library: catalog.library, service: catalog.service, serviceVersion: catalog.serviceVersion }, reviewers: { fr: reviewerA, ar: reviewerB }, client: buyer, foreign }) as CommerceFixture;
    commerceFixtures.push(fixture);
    await sql`insert into public.platform_user_roles(user_id,role_code) select user_id,'FINANCE_MANAGER' from unnest(${[reviewerA.userId, reviewerB.userId]}::uuid[]) user_id on conflict(user_id,role_code) do nothing`;
    // Policy windows are read in Casablanca time. One still in force is reused: two commission rules cannot overlap.
    const [dates] = await sql`with d as (select (clock_timestamp() at time zone 'Africa/Casablanca')::date today),
      p as (select v.* from public.contract_policy_versions_v1 v join public.contract_policy_decisions_v1 x on x.policy_version_id=v.id and x.decision='APPROVE' where v.service_id=${catalog.service!}::uuid)
      select d.today::text, (d.today+2)::text "until", greatest(d.today-1, coalesce((select max(valid_until) from p where kind='COMMISSION'), d.today-1))::text "commissionFrom",
        (select id::text from p where kind='COMMISSION' and valid_from<=d.today and (valid_until is null or valid_until>d.today) order by created_at desc limit 1) commission
      from d`;
    const window = { libraryId: catalog.library!, serviceId: catalog.service!, validUntil: dates!.until as string };
    if (dates!.commission) recordGap("Règle de commission déjà en vigueur d'un passage précédent : réutilisée, sans nouvelle preuve quatre-yeux.");
    // The contract template, with its dispute rule, is proposed and approved on screen by two administrators.
    const authorPage = await adminA.context.newPage();
    const reviewerPage = await adminB.context.newPage();
    const template = await publishTemplateOnScreen({ authorPage, reviewerPage, sql, validFrom: dates!.today as string, ...window });
    await authorPage.close();
    await reviewerPage.close();
    const servicePolicies = {
      template,
      commission: (dates!.commission as string | null) ?? await publishCommissionPolicy({ author: reviewerA, reviewer: reviewerB, validFrom: dates!.commissionFrom as string, ...window }),
    };
    const [mapped] = await sql`select m.category_code from public.service_tax_category_mappings m where m.service_version_id=${catalog.serviceVersion!}::uuid and m.valid_until>=(clock_timestamp() at time zone 'Africa/Casablanca')::date order by m.version desc limit 1`;
    if (mapped) { expect(mapped.category_code).toBe("OTHER_SERVICE"); recordGap("Correspondance TVA du service déjà publiée par un passage précédent : réutilisée."); }
    else await publishLinkedLocalFiscalMapping(fixture, { taxCategoryCode: "OTHER_SERVICE" });
    expect(await publishLinkedLocalChecklist(fixture), "checklist published").toBeTruthy();
    const signaturePolicy: unknown = await createLinkedLocalSignaturePolicy(fixture);
    return { fixture, policies: servicePolicies, signaturePolicy };
  };
  let itSetup!: Awaited<ReturnType<typeof adminSettings>>;
  await step("13. réglages administrateur : TVA, modèle de contrat, liste de contrôle (modèle de contrat à l'écran, le reste en arrière-plan)", async () => {
    tax = await ensureServiceTaxRule({ sql, author: reviewerA, reviewer: reviewerB, categoryCode: "OTHER_SERVICE" });
    if (tax.reused) recordGap("Règle TVA OTHER_SERVICE déjà active d'un passage précédent : réutilisée, sans nouvelle preuve quatre-yeux.");
    itSetup = await adminSettings(catalog!, clientActor!, [...providerActors, clientActor!, clientA.actor]);
    policies = itSetup.policies;
  });

  const clientPage = await clientContext!.newPage();
  clientPage.setDefaultTimeout(30_000);
  let requestId = "";
  const clientAPage = await clientA.context.newPage();
  clientAPage.setDefaultTimeout(30_000);
  const clientAId = clientA.actor.organizationId as string;
  let requestA = "";
  let rfqA = "";
  await step("14. client A : prédiagnostic guidé, enregistrement, puis demande (un champ manquant bloque)", async () => {
    await saveGuidedPrediagnostic(clientAPage, { domain: "digital", sector: "COMM", size: "TPE" }, catalog!.code);
    requestA = await requestFromFreeText({ page: clientAPage, sql, organizationId: clientAId, need: `Sauvegarde et restauration de nos données (test local ${run}).`, library: "IT", serviceCode: catalog!.code, regionCode, alreadyOnNeed: true });
  });
  await step("15. client A : complète la demande et ouvre la consultation", async () => {
    rfqA = await launchConsultation({ page: clientAPage, sql, organizationId: clientAId, requestId: requestA });
  });
  const offers: Array<{ id: string; current_version_id: string }> = [];
  await step("16. les trois sous-traitants envoient chacun leur devis", async () => {
    const prices = ["16800,00", "14200,00", "15500,00"];
    for (const [index, item] of networkProviders.entries()) {
      const page = await item.context.newPage();
      page.setDefaultTimeout(30_000);
      offers.push(await answerWithQuote({ page, sql, organizationId: item.organizationId, rfqId: rfqA, taxRuleVersionId: tax.taxRuleVersionId, unitPrice: prices[index]!, label: `Sauvegarde des données, offre ${index + 1}` }));
      await page.close();
    }
  });
  let contractA!: Awaited<ReturnType<typeof chooseQuoteAndContract>>;
  await step("17. client A : compare les trois devis, en choisit un avec son motif et génère le contrat", async () => {
    const contract = contractA = await chooseQuoteAndContract({ page: clientAPage, sql, organizationId: clientAId, requestId: requestA, quoteId: offers[1]!.id, reason: "Le prix le plus bas avec un contenu complet.", templateVersionId: policies.template });
    expect(contract.providerOrganizationId).toBe(networkProviders[1]!.organizationId);
    const [counted] = await sql`select count(*)::int n from public.quotes q join public.rfq_providers p on p.id=q.rfq_provider_id where p.rfq_id=${rfqA}::uuid and q.status in ('SUBMITTED','SELECTED','REJECTED','NOT_SELECTED')`;
    expect(counted!.n, "three quotes on the same request").toBeGreaterThanOrEqual(3);
  });
  await clientAPage.close();

  await step("18. client B : demande directe en texte libre et crée sa demande (un champ manquant bloque)", async () => {
    requestId = await requestFromFreeText({ page: clientPage, sql, organizationId: clientId, need: `Maintenance de nos postes informatiques et sauvegarde des données (test local ${run}).`, library: "IT", serviceCode: catalog!.code, regionCode });
  });
  const runMission = async ({ first, who, catalog, fixture, policies, signaturePolicy, clientContext, clientActor, provider, providerActor, requestId, unitPrice, quoteLabel, reason, deliveryLabel, reference }: {
    first: number; who: string; catalog: Catalog; fixture: CommerceFixture; policies: { template: string; commission: string }; signaturePolicy: unknown;
    clientContext: BrowserContext; clientActor: Actor; provider: NetworkProvider; providerActor: Actor; requestId: string; unitPrice: string; quoteLabel: string; reason: string; deliveryLabel: string; reference: string;
  }) => {
    const clientId = clientActor.organizationId as string;
    const providerId = provider.organizationId;
    const clientPage = await clientContext.newPage();
    clientPage.setDefaultTimeout(30_000);
    const providerPage = await provider.context.newPage();
    providerPage.setDefaultTimeout(30_000);
    let rfqId = "";
  await step(`${first}. ${who} : complète la demande et ouvre la consultation`, async () => {
    rfqId = await launchConsultation({ page: clientPage, sql, organizationId: clientId, requestId });
  });
  let quote!: { id: string; current_version_id: string };
  await step(`${first + 1}. ${who} : le prestataire accepte la consultation, rédige son devis et le soumet`, async () => {
    quote = await answerWithQuote({ page: providerPage, sql, organizationId: providerId, rfqId, taxRuleVersionId: tax.taxRuleVersionId, unitPrice, label: quoteLabel });
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let chain: any;
  await step(`${first + 2}. ${who} : compare, choisit le devis avec son motif et génère le contrat`, async () => {
    const contract = await chooseQuoteAndContract({ page: clientPage, sql, organizationId: clientId, requestId, quoteId: quote.id, reason, templateVersionId: policies.template });
    chain = { ...contract, locale: "fr", sessionId: requestId, requestId, clientOrganizationId: clientId };
  });
  await step(`${first + 3}. ${who} : les deux parties préparent la signature à l'écran, puis le client envoie le contrat (fournisseur simulé)`, async () => {
    chain = await archiveLinkedLocalContractPdfs(fixture, chain);
    chain = await completeLinkedLocalMockSignature(fixture, { chain, provider: { ...providerActor, taxCategoryCode: "OTHER_SERVICE" }, signaturePolicy, prepareViaScreens: () => prepareSignatureViaScreens({ clientPage, providerPage, sql, contractId: chain.contractId, clientUserId: clientActor!.userId, providerUserId: providerActor.userId }) });
  });
  await step(`${first + 4}. ${who} : crée la mission à partir du contrat signé`, async () => {
    chain.missionId = await createMission({ page: clientPage, sql, organizationId: clientId, contractId: chain.contractId });
  });
  let delivery!: Awaited<ReturnType<typeof submitDelivery>>;
  await step(`${first + 5}. ${who} : le prestataire livre et dépose sa preuve`, async () => {
    delivery = await submitDelivery({ page: providerPage, sql, organizationId: providerId, missionId: chain.missionId, label: deliveryLabel });
    // The antivirus worker is not running locally: the trusted service records the verdict for these exact bytes.
    const scanned = await service.rpc("record_delivery_proof_scan_result", { p_proof_id: delivery.proof.id, p_result: "CLEAN", p_engine_code: "LOCAL_KNOWN_FIXTURE_PDF", p_engine_version: "1", p_computed_sha256: delivery.proof.evidence_hash, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    expect(scanned.error, "proof scan verdict").toBeNull();
  });
  await step(`${first + 6}. ${who} : le prestataire coche la liste de contrôle et soumet le jalon`, async () => {
    await submitMilestone({ page: providerPage, sql, organizationId: providerId, missionId: chain.missionId, proofId: delivery.proof.id });
  });
  await step(`${first + 7}. ${who} : accepte le livrable puis le jalon`, async () => {
    await acceptDelivery({ page: clientPage, sql, organizationId: clientId, missionId: chain.missionId, deliverableId: delivery.deliverableId });
  });
  await clientPage.close();
  await providerPage.close();

  await step(`${first + 8}. ${who} : notation, paiement direct et répartition de la commission`, async () => {
    // The client rates the provider through the mission screen: quality and compliance come from the
    // reception facts, the client only gives the three 1-5 criteria.
    const ratingPage = await clientContext!.newPage();
    ratingPage.setDefaultTimeout(30_000);
    await ratingPage.goto(`${env.baseUrl}/fr/client/missions/${chain.missionId}/jalons`);
    const ratingForm = ratingPage.locator("section[aria-labelledby='mission-feedback-title'] form");
    await expect(ratingForm, "rating form open once the mission is completed").toBeVisible();
    for (const [criterion, value] of [["COMMUNICATION", "5"], ["PROFESSIONALISM", "4"], ["VALUE", "5"]] as const) await ratingForm.locator(`input[name=${criterion}][value="${value}"]`).check();
    await ratingForm.getByRole("button", { name: "Enregistrer la note" }).click();
    await expect(ratingForm.getByRole("status"), "client rating of the provider").toHaveText("La note est enregistrée.");
    await ratingPage.close();
    const [rating] = await sql`select satisfaction_basis_points, provider_organization_id::text from public.mission_provider_feedback where mission_id=${chain.missionId}::uuid`;
    expect(rating, "stored rating").toMatchObject({ satisfaction_basis_points: 9167, provider_organization_id: providerActor.organizationId });
    const [proof] = await sql`select c.status contract_status, m.status mission_status, (select count(*)::int from public.contract_signatures s where s.contract_version_id=${chain.contractVersionId}::uuid) signatures, (select price_minor::text from public.contract_versions where id=${chain.contractVersionId}::uuid) price_minor, (select q.subtotal_minor::text from public.contract_versions v join public.quote_versions q on q.id=v.selected_quote_version_id where v.id=${chain.contractVersionId}::uuid) price_ex_tax_minor
      from public.contracts c join public.missions m on m.contract_id=c.id where c.id=${chain.contractId}::uuid and m.id=${chain.missionId}::uuid`;
    expect(proof!.signatures).toBe(2);
    test.info().annotations.push({ type: "chaine-commerce", description: JSON.stringify({ service: catalog!.code, ...proof, missionId: chain.missionId }) });
    // Paiement direct (Matricia ne détient jamais le capital) : le client déclare, le sous-traitant confirme, la finance répartit.
    // The client pays the price with VAT; the commission is computed on the price without VAT.
    const priceMajor = (BigInt(proof!.price_minor as string) / 100n).toString();
    const priceExTaxMajor = (BigInt(proof!.price_ex_tax_minor as string) / 100n).toString();
    const paymentReference = reference;
    const clientPage = await clientContext!.newPage();
    clientPage.setDefaultTimeout(30_000);
    await clientPage.goto(`${env.baseUrl}/fr/client/missions/${chain.missionId}?organizationId=${clientActor!.organizationId}`);
    await clientPage.locator("details.client-ops > summary").first().click();
    const declare = clientPage.locator("[data-testid=direct-payment-declare] form");
    await expect(declare, "formulaire de déclaration de paiement").toBeVisible();
    await declare.locator("input[name=amount]").fill(priceMajor);
    await declare.locator("input[name=paidAt]").fill(new Date().toISOString().slice(0, 10));
    await declare.locator("select[name=method]").selectOption("BANK_TRANSFER");
    await declare.locator("input[name=reference]").fill(paymentReference);
    await declare.getByRole("button").last().click();
    await expect(declare.getByRole("status"), "paiement déclaré par le client").toBeVisible();
    await clientPage.close();

    const providerPage = await provider!.context.newPage();
    providerPage.setDefaultTimeout(30_000);
    await providerPage.goto(`${env.baseUrl}/fr/sous-traitant/facturation?organizationId=${provider!.organizationId}`);
    await providerPage.locator("details#facturation-operation > summary").click();
    const decide = providerPage.locator("[data-testid=direct-payment-decide-row]").filter({ hasText: paymentReference });
    await expect(decide, "paiement à confirmer chez le sous-traitant").toBeVisible();
    await decide.locator("textarea[name=reason]").fill("Virement reçu et rapproché du relevé bancaire.");
    await decide.locator("button[name=decision][value=confirm]").click();
    await expect(decide.getByRole("status").first(), "réception confirmée par le sous-traitant").toBeVisible();
    await providerPage.close();

    // La finance répartit la commission V2 : le rôle finance est accordé à l'administrateur A de ce test local.
    await sql`insert into public.platform_user_roles(user_id,role_code) select ${adminA.userId}::uuid,'FINANCE_MANAGER' where not exists(select 1 from public.platform_user_roles where user_id=${adminA.userId}::uuid and role_code='FINANCE_MANAGER' and revoked_at is null)`;
    const financePage = await adminA.context.newPage();
    financePage.setDefaultTimeout(30_000);
    await financePage.goto(`${env.baseUrl}/fr/administration/finance/regle-commission`);
    const allocate = financePage.locator("[data-testid=direct-payment-allocate-row]").filter({ hasText: paymentReference });
    await expect(allocate, "paiement confirmé à répartir côté finance").toBeVisible();
    const price = allocate.locator("input[name=price]");
    await expect(price, "le prix HT proposé vient du devis, pas du montant payé TTC").toHaveValue(`${priceExTaxMajor}.00`);
    await price.fill(priceMajor);
    await allocate.getByRole("button").last().click();
    await expect(allocate.getByRole("alert"), "le montant TTC saisi comme HT est refusé").toBeVisible();
    await price.fill(priceExTaxMajor);
    await allocate.getByRole("button").last().click();
    await expect(allocate.getByRole("status"), "commission répartie par la finance").toBeVisible();
    // Encaissement : la finance enregistre la commission HT reçue du sous-traitant (paiement simulé).
    await financePage.reload();
    const receipt = financePage.locator("[data-testid=commission-receipt-row]").filter({ hasText: paymentReference });
    await turnPagesUntil(financePage, receipt);
    await expect(receipt, "la commission répartie est à encaisser").toBeVisible();
    await receipt.locator("select[name=method]").selectOption("BANK_TRANSFER");
    await receipt.locator("input[name=reference]").fill(`${paymentReference}-COM`);
    await receipt.getByRole("button").last().click();
    await expect(receipt.getByRole("status"), "commission encaissée").toBeVisible();
    await financePage.reload();
    await turnPagesUntil(financePage, receipt);
    await expect(financePage.locator("[data-testid=commission-receipt-row]").filter({ hasText: paymentReference }), "la commission encaissée quitte la liste").toHaveCount(0);
    await financePage.close();
    const [received] = await sql`select a.commission_minor::text due, (select coalesce(sum(c.amount_minor),0)::text from public.mission_commission_receipts_v1 c where c.allocation_id=a.id) received
      from public.mission_commission_allocations a join public.direct_client_provider_payments p on p.id=a.payment_evidence_id where p.provider_reference=${paymentReference}`;
    expect(received!.received, "commission entièrement encaissée").toBe(received!.due);
    const [allocation] = await sql`select a.case_code, a.net_commission_minor::text net, (select count(*)::int from public.mission_commission_ledger_entries l where l.allocation_id=a.id) ledger_entries
      from public.mission_commission_allocations a join public.direct_client_provider_payments p on p.id=a.payment_evidence_id where p.provider_reference=${paymentReference}`;
    expect(allocation, "répartition enregistrée pour le paiement du cycle").toBeTruthy();
    const [base] = await sql`select a.price_ex_tax_minor::text from public.mission_commission_allocations a join public.direct_client_provider_payments p on p.id=a.payment_evidence_id where p.provider_reference=${paymentReference}`;
    expect(base!.price_ex_tax_minor, "commission computed on the price without VAT").toBe(proof!.price_ex_tax_minor);
    test.info().annotations.push({ type: "commission-mission", description: JSON.stringify(allocation) });
    // Règle : Mme Asma ne reçoit rien sur une mission IT, et reçoit une part sur toutes les autres.
    const [asma] = await sql`select l.amount_minor::text from public.mission_commission_ledger_entries l join public.mission_commission_allocations a on a.id=l.allocation_id
      join public.direct_client_provider_payments p on p.id=a.payment_evidence_id where p.provider_reference=${paymentReference} and l.beneficiary_code='ASMA_MATRICIA'`;
    if (catalog.code!.startsWith("IT-")) {
      expect(allocation!.case_code, "mission IT : cas E").toBe("E");
      expect(Number(asma!.amount_minor), "mission IT : aucune part pour Mme Asma").toBe(0);
    } else {
      expect(allocation!.case_code, "mission hors IT : jamais le cas IT").not.toBe("E");
      expect(Number(asma!.amount_minor), "mission hors IT : une part pour Mme Asma").toBeGreaterThan(0);
    }
    recordGap("La commission répartie n'alimente pas encore le P&L franchise.");
  });
  };
  await runMission({ first: 19, who: "client B", catalog: catalog!, ...itSetup, clientContext: clientContext!, clientActor: clientActor!, provider: provider!, providerActor, requestId, unitPrice: "15000,00", quoteLabel: "Maintenance informatique et sauvegarde", reason: "Meilleur rapport entre le prix et le contenu.", deliveryLabel: "Intervention terminée, sauvegarde vérifiée.", reference: `CYCLE-${run}-IT` });
  // One signature policy may be active at a time in DEVELOPMENT: the IT one is revoked before the next service.
  await disableLinkedLocalSignaturePolicies(itSetup.fixture);

  // Client A disputes the delivery of its own mission instead of accepting it.
  const disputed = networkProviders[1]!;
  const disputedActor = providerActors[1]!;
  let setupA!: Awaited<ReturnType<typeof adminSettings>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let chainA: any;
  const clientAScreen = await clientA.context.newPage();
  clientAScreen.setDefaultTimeout(30_000);
  const disputedPage = await disputed.context.newPage();
  disputedPage.setDefaultTimeout(30_000);
  await step("28. client A et son prestataire préparent la signature à l'écran, puis le contrat est envoyé (fournisseur simulé)", async () => {
    setupA = await adminSettings(catalog!, clientA.actor, [disputedActor, clientA.actor]);
    chainA = { ...contractA, locale: "fr", sessionId: requestA, requestId: requestA, clientOrganizationId: clientAId };
    chainA = await archiveLinkedLocalContractPdfs(setupA.fixture, chainA);
    chainA = await completeLinkedLocalMockSignature(setupA.fixture, { chain: chainA, provider: { ...disputedActor, taxCategoryCode: "OTHER_SERVICE" }, signaturePolicy: setupA.signaturePolicy, prepareViaScreens: () => prepareSignatureViaScreens({ clientPage: clientAScreen, providerPage: disputedPage, sql, contractId: chainA.contractId, clientUserId: clientA.actor.userId, providerUserId: disputedActor.userId }) });
  });
  let deliveryA!: Awaited<ReturnType<typeof submitDelivery>>;
  await step("29. client A crée la mission, le prestataire livre et dépose sa preuve", async () => {
    chainA.missionId = await createMission({ page: clientAScreen, sql, organizationId: clientAId, contractId: chainA.contractId });
    deliveryA = await submitDelivery({ page: disputedPage, sql, organizationId: disputed.organizationId, missionId: chainA.missionId, label: "Sauvegarde mise en place." });
    const scanned = await service.rpc("record_delivery_proof_scan_result", { p_proof_id: deliveryA.proof.id, p_result: "CLEAN", p_engine_code: "LOCAL_KNOWN_FIXTURE_PDF", p_engine_version: "1", p_computed_sha256: deliveryA.proof.evidence_hash, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    expect(scanned.error, "proof scan verdict").toBeNull();
  });
  let disputeId = "";
  await step("30. client A conteste la livraison et ouvre un litige", async () => {
    disputeId = await openDispute({ page: clientAScreen, sql, organizationId: clientAId, missionId: chainA.missionId });
  });
  await step("31. le prestataire répond au litige", async () => {
    await respondToDispute({ page: disputedPage, sql, organizationId: disputed.organizationId, caseId: disputeId });
  });
  await step("32. l'administrateur examine les preuves et rend sa décision", async () => {
    const page = await adminA.context.newPage();
    page.setDefaultTimeout(30_000);
    await decideDispute({ page, sql, caseId: disputeId, outcome: "MINOR_CORRECTION" });
    await page.close();
  });
  await clientAScreen.close();
  await disputedPage.close();
  await disableLinkedLocalSignaturePolicies(setupA.fixture);
  recordGap("Avoir : il porte sur une facture Matricia au sous-traitant, émise seulement par la clôture de facturation périodique (service). Un cycle d'une journée ne peut pas en produire : non joué.");

  // The first IT sous-traitant now buys accounting and communication services for its own company.
  const buyer = provider!;
  const buyerActor = providerActor;
  await step("33. le sous-traitant IT demande le Mode Client, l'administrateur l'approuve et vérifie son identité de client", async () => {
    const page = await buyer.context.newPage();
    page.setDefaultTimeout(30_000);
    await page.goto(`/fr/sous-traitant/mode-client?organizationId=${buyer.organizationId}`);
    await page.getByRole("button", { name: "Demander le Mode Client" }).click();
    const request = async () => (await sql`select id::text, status from public.organization_access_requests where organization_id=${buyer.organizationId}::uuid and requested_role_code='CLIENT_OWNER' order by created_at desc limit 1`)[0];
    await expect.poll(async () => (await request())?.status, { timeout: 30_000 }).toBe("PENDING");
    const requestRow = await request();
    const admin = await adminA.context.newPage();
    admin.setDefaultTimeout(30_000);
    await admin.goto("/fr/organisation/roles");
    const approve = admin.locator("form").filter({ has: admin.locator(`input[name=requestId][value="${requestRow!.id}"]`) }).filter({ has: admin.locator("input[name=decision][value=APPROVE]") });
    await approve.locator("input[name=confirmed]").check();
    await approve.getByRole("button").click();
    await expect.poll(async () => (await request())?.status, { timeout: 30_000 }).toBe("APPROVED");
    await admin.close();
    await page.reload();
    await expect(page.locator(`a[href*='/fr/client']`).first(), "client space opened for the sous-traitant").toBeVisible();
    await page.close();
    // A contract needs the client legal identity too: same ICE, IF and RC as the verified company.
    const held = Object.fromEntries((await sql`select identifier_type, normalized_value from public.organization_identifiers where organization_id=${buyer.organizationId}::uuid and is_active`).map((row) => [row.identifier_type as string, row.normalized_value as string]));
    const activated = await activateClient({ sql, service, actor: buyerActor, reviewerA, reviewerB, run, identifiers: { fiscal: held.IF!, registration: held.RC! } });
    expect(activated).toMatchObject({ case_status: "VERIFIED" });
    recordGap("Un sous-traitant qui devient client doit redéposer trois pièces et repasser la conformité, alors que son identité est déjà vérifiée comme prestataire.");
  });

  const serviceProviders: Array<{ provider: NetworkProvider; actor: Actor; catalog: Catalog }> = [];
  await step("34. les prestataires comptabilité et communication créent leur société et se qualifient", async () => {
    for (const [libraryCode, serviceCode, label, activity] of [["ACC", "ACC-CLEANUP", "Cabinet comptable", "Comptabilité et remise en ordre des comptes (test local)"], ["COM", "COM-DIGITAL-ADS", "Agence communication", "Publicité et communication numérique (test local)"]] as const) {
      const catalog = await loadCatalog(libraryCode, serviceCode);
      expect(catalog, `${serviceCode} published with its questionnaires`).toBeTruthy();
      const item = await onboardProvider({ address: email(`provider-${libraryCode.toLowerCase()}`), providerName: `${label} ${run}`, tag: libraryCode, activity, invitation: null });
      const actor = await actorFor(item.context, item.organizationId, item.address);
      await qualify(item, actor, catalog!);
      serviceProviders.push({ provider: item, actor, catalog: catalog! });
    }
  });

  const plans = [
    { first: 35, label: "comptabilité", unitPrice: "6500,00", need: `Nos comptes ont du retard et doivent être remis en ordre (test local ${run}).`, quoteLabel: "Remise en ordre de la comptabilité", deliveryLabel: "Comptes remis en ordre et rapprochés." },
    { first: 45, label: "communication", unitPrice: "9000,00", need: `Nous voulons des publicités en ligne pour trouver de nouveaux clients (test local ${run}).`, quoteLabel: "Campagne de publicité en ligne", deliveryLabel: "Campagne livrée avec son rapport." },
  ] as const;
  for (const [index, plan] of plans.entries()) {
    const target = serviceProviders[index]!;
    let setup!: Awaited<ReturnType<typeof adminSettings>>;
    let requestId = "";
    const guided = index === 0;
    await step(`${plan.first}. sous-traitant client, ${plan.label} : ${guided ? "prédiagnostic guidé de sa société" : "demande directe en texte libre"}, puis demande`, async () => {
      setup = await adminSettings(target.catalog, buyerActor, [buyerActor, target.actor]);
      const page = await buyer.context.newPage();
      page.setDefaultTimeout(30_000);
      const code = target.catalog.code!;
      if (guided) await saveGuidedPrediagnostic(page, { domain: "finance", sector: "COMM", size: "TPE" }, code);
      requestId = await requestFromFreeText({ page, sql, organizationId: buyer.organizationId, need: plan.need, library: guided ? "ACC" : "COM", serviceCode: code, regionCode, alreadyOnNeed: guided });
      await page.close();
    });
    await runMission({ first: plan.first + 1, who: `sous-traitant client, ${plan.label}`, catalog: target.catalog, ...setup, clientContext: buyer.context, clientActor: buyerActor, provider: target.provider, providerActor: target.actor, requestId, unitPrice: plan.unitPrice, quoteLabel: plan.quoteLabel, reason: "L'offre répond au besoin décrit.", deliveryLabel: plan.deliveryLabel, reference: `CYCLE-${run}-${target.catalog.code}` });
    await disableLinkedLocalSignaturePolicies(setup.fixture);
  }
  await Promise.all(serviceProviders.map((item) => item.provider.context.close()));
  await (clientContext as BrowserContext | null)?.close();
}

// Watching mode (headed runs): FULL_CYCLE_STEP_PAUSE_MS holds every browser after each step,
// FULL_CYCLE_SLOW_MO_MS slows each browser action down. Both default to 0 (CI speed).
const stepPauseMs = Math.max(0, Number.parseInt(process.env.FULL_CYCLE_STEP_PAUSE_MS ?? "0", 10) || 0);
const slowMoMs = Math.max(0, Number.parseInt(process.env.FULL_CYCLE_SLOW_MO_MS ?? "0", 10) || 0);
if (slowMoMs > 0) test.use({ launchOptions: { slowMo: slowMoMs } });
// FULL_CYCLE_CHANNEL=chrome shows the run in the installed Google Chrome (temporary profile) instead of Chromium.
if (process.env.FULL_CYCLE_CHANNEL) test.use({ channel: process.env.FULL_CYCLE_CHANNEL });
async function step<T>(title: string, body: () => Promise<T>): Promise<T> {
  if (filmMode) {
    // The banner is shown first and read, then the step runs and the display follows each field filled.
    setBanner(title, "annonce");
    await new Promise((resolve) => setTimeout(resolve, bannerMs));
    setBanner(title, "en cours");
  }
  const result = await test.step(title, body);
  if (filmMode) setBanner(title, "terminée", true);
  if (stepPauseMs > 0) {
    console.log(`FULL_CYCLE_PAUSE ${stepPauseMs} ms — étape terminée : ${title}`);
    await new Promise((resolve) => setTimeout(resolve, stepPauseMs));
  }
  return result;
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  sql = postgres(env.databaseUrl, { max: 2, prepare: false });
  const [environment] = await sql`select environment from private.admin_execution_environment_v1 where singleton`;
  expect(environment?.environment, "local database must be a DEVELOPMENT environment").toBe("DEVELOPMENT");
});

test.afterAll(async () => {
  if (!sql) return;
  // Fixture housekeeping only (same convention as the existing local runners).
  for (const fixture of commerceFixtures) {
    // Signature simulation policies are revoked by their reviewer before the accounts are neutralised.
    await disableLinkedLocalSignaturePolicies(fixture).catch((error: Error) => console.log(`CLEANUP_SIGNATURE_POLICIES ${error.message}`));
    await clearLinkedLocalArtifacts(fixture).catch((error: Error) => console.log(`CLEANUP_ARTIFACTS ${error.message}`));
    await clearLinkedLocalDeliveryFiles(fixture).catch((error: Error) => console.log(`CLEANUP_DELIVERY_FILES ${error.message}`));
  }
  if (franchiseId) await sql`update public.franchises set status='TERMINATED',updated_at=clock_timestamp(),row_version=row_version+1 where id=${franchiseId}::uuid and status<>'TERMINATED'`;
  if (grantedRoles.length) await sql`delete from public.platform_user_roles where user_id=any(${grantedRoles}::uuid[])`;
  const service = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const id of createdUsers) await service.auth.admin.updateUserById(id, { ban_duration: "876000h", app_metadata: { p05_e2e_fixture: true, p05_e2e_neutralized: true } });
  await sql.end();
  if (gaps.length) console.log(`MANQUES_PRODUIT ${JSON.stringify([...new Set(gaps)])}`);
});

test("franchise IT: candidature, activation, network invitations and money terms", async ({ browser }) => {
  installFilm(browser);
  test.setTimeout(2_400_000 + stepPauseMs * 20 + (slowMoMs > 0 ? 1_800_000 : 0) + (filmMode ? 3_600_000 : 0));
  const started = new Date();
  // Real mode: the candidate also receives the application acknowledgement and mandate e-mails.
  const candidateEmail = realEmail ? invitee("candidate") : email("candidate");
  const [free] = await sql`select r territory from unnest(${regions}::text[]) r where not exists(select 1 from public.franchises f join public.catalog_libraries l on l.id=f.library_id where l.code='IT' and f.territory_code=r and f.status='ACTIVE') limit 1`;
  const territory = free?.territory as string | undefined;
  expect(territory, "a free IT territory").toBeTruthy();

  const candidateContext = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
  const candidate = await candidateContext.newPage();
  candidate.setDefaultTimeout(30_000);

  await step("1. candidature publique /fr/franchise/candidature", async () => {
    const digest = createHash("sha256").update(`application-${run}`).digest();
    await candidate.setExtraHTTPHeaders({ "x-forwarded-for": `127.${digest[0]}.${digest[1]}.${digest[2]}` });
    await candidate.goto("/fr/franchise/candidature");
    const form = candidate.locator("#candidature-franchise form");
    await form.locator("input[name=displayName]").fill(`Candidat IT ${run}`);
    await form.locator("input[name=replyEmail]").fill(candidateEmail);
    await form.locator("select[name=zone]").selectOption(territory!);
    await form.locator("select[name=profile]").selectOption({ index: 1 });
    const itDomain = await form.locator("select[name=domain] option").evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).find((value) => value.startsWith("IT — ")));
    expect(itDomain, "IT library in the public domain list").toBeTruthy();
    await form.locator("select[name=domain]").selectOption(itDomain!);
    await form.locator("select[name=availability]").selectOption({ index: 1 });
    await form.locator("textarea[name=motivation]").fill("Je souhaite développer le réseau IT de Matricia sur ce territoire avec une équipe locale.");
    await form.locator("input[type=checkbox]").check();
    await form.locator("button[type=submit]").click();
    await expect(form.getByRole("status")).toBeVisible();
    if (realEmail) await expect(form.getByRole("status"), "acknowledgement really sent by Resend").toContainText("vient de vous être envoyée par e-mail");
    const [application] = await sql`select id::text, status, territory_code from public.franchise_applications where reply_email=${candidateEmail}`;
    expect(application).toMatchObject({ status: "REGISTERED", territory_code: territory });
    if (!realEmail) recordGap("L'accusé de réception de candidature et le code privé de mandat partent par l'adaptateur de notifications (Resend/DEMO), pas par Supabase Auth : ils n'arrivent jamais dans Mailpit en local.");
  });

  let candidateOrganizationId = "";
  await step("2. compte, organisation et rattachement par le candidat (inscription réelle, OTP Mailpit)", async () => {
    await registerViaUi(candidate, candidateEmail);
    // Follow the candidate file own link: "Créer la société franchisée".
    await candidate.goto("/fr/franchise/candidature");
    const createLink = candidate.getByRole("link", { name: "Créer la société franchisée" });
    const createPath = await createLink.getAttribute("href");
    expect(createPath).toContain("role=franchise");
    candidateOrganizationId = await createOrganizationViaUi(candidate, `Franchise IT ${run}`, "FRANCHISE_OWNER", createPath!);
    // The candidate attaches the operator company to their own application file.
    await candidate.goto("/fr/franchise/candidature");
    const file = candidate.locator("form").filter({ has: candidate.locator("select[name=organizationId]") }).first();
    await file.locator("select[name=organizationId]").selectOption(candidateOrganizationId);
    await file.getByRole("button", { name: /Rattacher/ }).click();
    await expect(candidate.getByText(`Société rattachée : Franchise IT ${run}`)).toBeVisible();
    await expect.poll(async () => (await sql`select organization_id::text from public.franchise_applications where reply_email=${candidateEmail}`)[0]?.organization_id).toBe(candidateOrganizationId);
  });

  const adminA = await adminContext(browser, "admin-a");
  const adminB = await adminContext(browser, "admin-b");
  const adminPage = await adminA.context.newPage();
  adminPage.setDefaultTimeout(30_000);
  let applicationId = "";
  await step("3. revue admin : société, pièces, proposition de mandat", async () => {
    let card = await applicationCard(adminPage, candidateEmail);
    await card.locator("textarea[name=reason], input[name=reason]").first().fill("Revue société complète du candidat");
    await card.getByRole("button", { name: "Passer en revue société" }).click();
    await expect.poll(async () => (await sql`select status from public.franchise_applications where reply_email=${candidateEmail}`)[0]?.status).toBe("COMPANY_REVIEW");
    card = await applicationCard(adminPage, candidateEmail);
    await card.locator("textarea[name=reason], input[name=reason]").first().fill("Pièces justificatives demandées");
    await card.getByRole("button", { name: "Demander les pièces" }).click();
    await expect.poll(async () => (await sql`select status from public.franchise_applications where reply_email=${candidateEmail}`)[0]?.status).toBe("DOCUMENT_REVIEW");
    card = await applicationCard(adminPage, candidateEmail);
    await expect(card).toContainText("Liée");
    card = await applicationCard(adminPage, candidateEmail);
    const propose = card.locator("details").filter({ has: adminPage.getByText("Mandat proposé au candidat") }).first();
    await expect(propose).toHaveAttribute("open", "");
    await expect(propose).toContainText("droit d’entrée nul et exonéré");
    await propose.locator("[name=mandateTermMonths]").fill("24");
    await propose.locator("textarea[name=reason], input[name=reason]").fill("Proposition du mandat IT");
    await propose.getByRole("button", { name: "Proposer le mandat" }).click();
    await expect.poll(async () => (await sql`select franchise_id::text from public.franchise_applications where reply_email=${candidateEmail}`)[0]?.franchise_id, { timeout: 30_000 }).toBeTruthy();
    const [row] = await sql`select a.id::text application_id, a.franchise_id::text, f.franchise_type, f.operator_code, m.entry_fee_minor::text, m.entry_fee_mode, m.franchisee_share_bps, m.neoxa_share_bps, m.matricia_share_bps
      from public.franchise_applications a join public.franchises f on f.id=a.franchise_id join public.franchise_mandate_versions m on m.franchise_id=f.id where a.reply_email=${candidateEmail} order by m.version desc limit 1`;
    applicationId = row!.application_id;
    franchiseId = row!.franchise_id;
    expect(row).toMatchObject({ franchise_type: "IT", operator_code: "HATIM_AHMITECH", entry_fee_minor: "0", entry_fee_mode: "EXEMPT", franchisee_share_bps: 5000, neoxa_share_bps: 5000, matricia_share_bps: 0 });
    const proof = await auditAndOutbox(candidateOrganizationId, started);
    expect(proof.audits, "proposal audit").toBeGreaterThan(0);
    expect(proof.events, "proposal outbox").toBeGreaterThan(0);
  });

  const code = randomBytes(32).toString("base64url");
  await step("4. code privé : rotation gouvernée (l'e-mail n'est pas lisible localement)", async () => {
    const client = await sessionClient(adminA.context);
    const rotated = await client.rpc("rotate_franchise_application_invitation_code", { p_application_id: applicationId, p_token_hash: createHash("sha256").update(code, "utf8").digest("hex"), p_reason: "Code transmis hors e-mail pour le test local", p_idempotency_key: randomUUID() });
    expect(rotated.error, "rotation").toBeNull();
  });

  await step("5. double validation : l'administrateur B approuve le mandat", async () => {
    const page = await adminB.context.newPage();
    const card = await applicationCard(page, candidateEmail);
    const approve = card.locator("details").filter({ has: page.getByText("Approbation centrale du mandat") }).first();
    await expect(approve).toHaveAttribute("open", "");
    await approve.locator("textarea[name=reason], input[name=reason]").fill("Approbation indépendante du mandat IT");
    await approve.getByRole("button", { name: "Approuver le mandat" }).click();
    await expect.poll(async () => (await sql`select r.status from public.franchise_approval_requests r where r.franchise_id=${franchiseId}::uuid order by r.requested_at desc limit 1`)[0]?.status, { timeout: 30_000 }).toBe("APPROVED");
  });

  await step("6. activation par le candidat (MFA, mode démo non contractuel)", async () => {
    await elevateBrowserSession(candidateContext);
    const [invitation] = await sql`select id::text from public.franchise_invitations where franchise_id=${franchiseId}::uuid order by created_at desc limit 1`;
    await candidate.goto(`/fr/franchise/invitations/${invitation!.id}`);
    const form = candidate.locator("form").filter({ has: candidate.locator("[name=invitationToken]") }).first();
    await form.locator("[name=invitationToken]").fill(code);
    const demo = form.locator("input[name=mode][value=NON_CONTRACTUAL_DEMO]");
    if (await demo.count()) await demo.check();
    await form.locator("input[name=demoConfirmed]").check();
    await form.locator("button[type=submit]").last().click();
    await expect.poll(async () => (await sql`select status, activation_mode from public.franchises where id=${franchiseId}::uuid`)[0], { timeout: 30_000 }).toMatchObject({ status: "ACTIVE", activation_mode: "NON_CONTRACTUAL_DEMO" });
    const [evidence] = await sql`select count(*)::int n from public.franchise_activation_evidence where franchise_id=${franchiseId}::uuid and activation_mode='NON_CONTRACTUAL_DEMO'`;
    expect(evidence!.n).toBe(1);
    const [organization] = await sql`select status from public.organizations where id=${candidateOrganizationId}::uuid`;
    expect(organization!.status).toBe("ACTIVE");
  });

  const invited = { PROVIDER: [invitee("provider1"), invitee("provider2"), invitee("provider3")], CLIENT: [invitee("client1"), invitee("client2")] } as const;
  await step("7. le franchisé invite trois sous-traitants et deux clients", async () => {
    for (const [type, path] of [["PROVIDER", "fournisseurs"], ["CLIENT", "clients"]] as const) {
      for (const [index, address] of invited[type].entries()) {
        await candidate.goto(`/fr/franchise/${path}/inviter?organizationId=${candidateOrganizationId}&franchiseId=${franchiseId}`);
        const form = candidate.locator("form").filter({ has: candidate.locator("input[name=contactEmail]") }).first();
        await form.locator("input[name=displayName]").fill(`Invité ${type} ${index + 1}`);
        await form.locator("input[name=contactEmail]").fill(address);
        await form.locator("input[name=organizationName]").fill(`Organisation ${type} ${index + 1} ${run}`);
        await form.locator("input[name=contactPermissionConfirmed]").check();
        await form.locator("button[type=submit]").click();
        await expect.poll(async () => (await sql`select status from public.franchise_network_invitations where lower(contact_email)=${address}`)[0]?.status, { timeout: 30_000 }).toBe("QUEUED");
      }
    }
    const [events] = await sql`select count(*)::int n from public.event_outbox where event_type='FranchiseNetworkInvitationRequestedV1' and organization_id=${candidateOrganizationId}::uuid`;
    expect(events!.n, "one Outbox event per invitation").toBe(invited.PROVIDER.length + invited.CLIENT.length);
  });

  await step(env.publicOrigin ? `8. livraison des invitations par le consommateur Outbox (${realEmail ? "Resend réel" : "DEMO, aucun envoi"})` : "8. invitations en attente de livraison (QUEUED) : pas d'origine https", async () => {
    const addresses = [...invited.PROVIDER, ...invited.CLIENT];
    if (realEmail || env.publicOrigin) {
      // The governed Outbox consumer route, exactly as the dispatcher calls it.
      const events = await sql`select o.id::text, o.event_type, o.aggregate_id::text, o.occurred_at, o.correlation_id::text, o.payload
        from public.event_outbox o join public.franchise_network_invitations i on i.id::text=o.aggregate_id::text
        where o.event_type='FranchiseNetworkInvitationRequestedV1' and lower(i.contact_email)=any(${addresses}::text[]) order by o.id`;
      expect(events.length).toBe(addresses.length);
      for (const event of events) {
        const response = await fetch(`${env.baseUrl}/api/internal/outbox`, {
          method: "POST",
          headers: { authorization: `Bearer ${env.webhookSecret}`, "content-type": "application/json" },
          body: JSON.stringify({ id: event.id, eventType: event.event_type, aggregateId: event.aggregate_id, occurredAt: new Date(event.occurred_at).toISOString(), correlationId: event.correlation_id, payload: event.payload }),
        });
        const outcome = ((await response.json()) as { outcome?: string; code?: string });
        if (env.publicOrigin) expect({ status: response.status, outcome: outcome.outcome }).toEqual({ status: 202, outcome: "FRANCHISE_NETWORK_INVITATION_SENT" });
        else expect({ status: response.status, outcome: outcome.outcome }).toEqual({ status: 503, outcome: "FRANCHISE_NETWORK_ORIGIN_INVALID" });
      }
      const sent = await sql`select status, delivery_mode, provider_message_id from public.franchise_network_invitations where lower(contact_email)=any(${addresses}::text[])`;
      if (env.publicOrigin) {
        expect(sent.every((row) => row.status === "SENT" && row.delivery_mode === (realEmail ? "EXTERNAL" : "NON_CONTRACTUAL_DEMO") && String(row.provider_message_id ?? "").length > 2), "4 invitations delivered by the Outbox consumer").toBe(true);
      } else {
        expect(sent.every((row) => row.status === "QUEUED")).toBe(true);
        recordGap("Envoi réel : accusé de candidature et e-mails de mandat partis par Resend ; les 4 invitations réseau restent QUEUED faute d'origine https (FULL_CYCLE_PUBLIC_ORIGIN, tunnel vers le port 5190).");
      }
    } else {
      const rows = await sql`select status from public.franchise_network_invitations where lower(contact_email)=any(${addresses}::text[])`;
      expect(rows.every((row) => row.status === "QUEUED")).toBe(true);
      recordGap("Invitations réseau : le consommateur Outbox (invitation-consumer.ts) refuse toute origine non https (FRANCHISE_NETWORK_ORIGIN_INVALID) et l'ouverture exige le statut SENT ; en local http aucune invitation ne part, et aucun invité ne peut l'accepter sur /rejoindre-reseau.");
    }
    recordGap("Paiements : l'encaissement de la commission est tracé (montant HT) mais aucune facture de commission avec TVA n'est émise pour la répartition ; la commission n'alimente pas le P&L franchise (post_franchise_pnl_entry refuse REVENUE) ; une clôture n'est possible qu'après la fin de la période.");
  });

  await step("9. relevé franchise : conditions économiques versionnées en unités mineures", async () => {
    const [terms] = await sql`select f.franchise_type, m.entry_fee_minor::text, m.franchisee_share_bps, m.neoxa_share_bps, m.matricia_share_bps, m.distribution_basis, r.franchise_type rule_type, r.version rule_version
      from public.franchises f join public.franchise_mandate_versions m on m.id=f.current_mandate_version_id join public.franchise_economic_rule_versions r on r.id=m.economic_rule_version_id where f.id=${franchiseId}::uuid`;
    expect(terms).toMatchObject({ franchise_type: "IT", entry_fee_minor: "0", franchisee_share_bps: 5000, neoxa_share_bps: 5000, matricia_share_bps: 0, distribution_basis: "DISTRIBUTABLE_PROFIT", rule_type: "IT" });
    await candidate.goto(`/fr/franchise/finance?organizationId=${candidateOrganizationId}&franchiseId=${franchiseId}`);
    await expect(candidate.locator("body")).not.toContainText("MANDATE_REQUIRED");
  });

  const onboardProvider: OnboardProvider = async ({ address, providerName, tag, activity: activityText, invitation }) => {
    const inviteeContext = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
    const page = await inviteeContext.newPage();
    page.setDefaultTimeout(30_000);
    const joinPath = invitation ? `/fr/rejoindre-reseau?${new URLSearchParams({ invitationId: invitation.id, token: createHmac("sha256", env.appKey).update(`matricia.franchise.network.invitation.v1:${invitation.id}`).digest("base64url") })}` : "";

    // 10a. Real sign-up with the invited address (Supabase Auth OTP read in the local Mailpit).
    const userId = await registerViaUi(page, address);
    let elevated = false;
    if (invitation?.status === "SENT") {
      await elevateBrowserSession(inviteeContext);
      elevated = true;
      await page.goto(joinPath);
      await page.getByRole("button", { name: "Ouvrir mon invitation" }).click();
      await expect.poll(async () => (await sql`select status from public.franchise_network_invitations where id=${invitation!.id}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("OPENED");
      // No ACTIVE provider organisation yet: the page sends the invitee to provider onboarding.
      await expect(page.locator("a[href*='role=fournisseur']")).toBeVisible();
    }

    // 10b. Provider company (PROVIDER_OWNER, PENDING until qualification).
    const organizationId = await createOrganizationViaUi(page, providerName, "PROVIDER_OWNER");
    const [owner] = await sql`select o.status, private.has_org_role(o.id, array['PROVIDER_OWNER'], ${userId}::uuid) owner, (select normalized_value from public.organization_identifiers where organization_id=o.id and identifier_type='ICE' and is_active) ice from public.organizations o where o.id=${organizationId}::uuid`;
    expect(owner).toMatchObject({ status: "PENDING", owner: true });
    const providerClient = await sessionClient(inviteeContext);
    const identity = async () => { const result = await providerClient.rpc("get_my_provider_legal_identity_v1", { p_organization_id: organizationId }); expect(result.error).toBeNull(); return result.data as { profile_version: number; provider_profile_ready: boolean; currently_verified: boolean; submission?: { profile_version?: number } | null }; };

    // 10c. Legal identity, activity profile and four documents (incl. partner contract) through the provider UI.
    const fiscal = String(Number.parseInt(createHash("sha256").update(organizationId).digest("hex").slice(0, 10), 16) % 100_000_000).padStart(8, "0");
    const profile: Record<string, string> = {
      legalForm: "SARL", incorporationDate: "2020-01-01", activity: activityText, sector: "Technologies et services numériques",
      employeeCount: "4", registeredCity: "Casablanca", addressLine1: "Adresse de test local — non officielle", postalCode: "20000", contactPhone: "0600000000",
      contactEmail: address, representativeFirstName: "Jalil", representativeLastName: "Test", representativeTitle: "Gérant", representativeEmail: address,
      representativePhone: "0600000001", representativePower: "Procuration signée", ifNumber: fiscal, rcNumber: `RC${run}${tag}`, website: "",
    };
    await page.goto(`/fr/sous-traitant/identite?organizationId=${organizationId}`);
    const legal = page.locator("form").filter({ has: page.locator("[name=legalForm]") }).first();
    const answerLists = new Set(["legalForm", "sector", "representativeTitle", "representativePower"]);
    // The profile is a 5-step wizard: show every step to fill it, then open the last one, which holds the save button.
    await legal.evaluate((form) => form.querySelectorAll("fieldset[hidden]").forEach((step) => step.removeAttribute("hidden")));
    for (const [name, value] of Object.entries(profile)) {
      const field = legal.locator(`[name="${name}"]`);
      if (answerLists.has(name)) await field.selectOption(value); else await field.fill(value);
    }
    await legal.locator("[name=accuracyConfirmed]").check();
    await legal.locator("[name=representationAuthorized]").check();
    await legal.locator("nav button").last().click();
    await legal.getByRole("button").last().click();
    await expect.poll(async () => (await identity()).profile_version, { timeout: 30_000 }).toBe(1);

    await page.goto(`/fr/sous-traitant/qualification?organizationId=${organizationId}`);
    const activity = page.locator("form").filter({ has: page.locator("textarea[name=activitySummary]") }).first();
    await activity.locator("[name=activitySummary]").fill(`Équipe : ${activityText}.`);
    await activity.locator("[name=teamSize]").fill("4");
    await activity.locator("[name=yearsExperience]").fill("3");
    await activity.locator("[name=accountingContactEmail]").fill(address);
    await activity.getByRole("button").last().click();
    await expect.poll(async () => (await identity()).provider_profile_ready, { timeout: 30_000 }).toBe(true);

    const documents: Array<{ id: string; sha256: string }> = [];
    for (const kind of ["LEGAL", "FISCAL", "INSURANCE", "PARTNER_CONTRACT"] as const) {
      const bytes = localFixturePdf(["TEST ONLY / NON CONTRACTUEL / NOT AN OFFICIAL DOCUMENT", kind, `Organization: ${organizationId}`, `ICE: ${owner!.ice}`, `IF: ${fiscal}`, `RC: ${profile.rcNumber}`]) as Buffer;
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const form = page.locator("form").filter({ has: page.locator("input[name=documentFile]") }).first();
      await form.locator("[name=documentFile]").setInputFiles({ name: `TEST_${kind}_${run}.pdf`, mimeType: "application/pdf", buffer: bytes });
      await form.locator("[name=documentKind]").selectOption(kind);
      await form.locator("[name=code]").fill(`FFC_${run}_${tag}_${kind}`);
      await form.locator("[name=issuerName]").fill("Pièce de test local — aucun émetteur officiel");
      await form.locator("[name=referenceNumber]").fill(`FFC_${run}_${tag}_${kind}`);
      await form.locator("[name=issuedOn]").fill(new Date().toISOString().slice(0, 10));
      await form.locator("[name=expiresOn]").fill(new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10));
      await form.locator("[name=changeReason]").fill("Pièce PDF synthétique pour le test local de qualification.");
      await form.getByRole("button").last().click();
      await expect.poll(async () => (await sql`select id::text from public.provider_document_versions where provider_organization_id=${organizationId}::uuid and content_hash=${sha256} and status='SUBMITTED'`).length, { timeout: 30_000 }).toBe(1);
      const [version] = await sql`select id::text from public.provider_document_versions where provider_organization_id=${organizationId}::uuid and content_hash=${sha256} and status='SUBMITTED'`;
      documents.push({ id: version!.id, sha256 });
      await page.reload();
    }

    // 10d. Scanner port (no antivirus runs locally): the trusted service claims exactly these
    // four uploads and records CLEAN only for the known synthetic bytes it re-hashes.
    const service = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const ours = new Map<string, { id: string; sha256: string }>();
    for (const document of documents) {
      const [job] = await sql`select j.id::text, j.storage_object_path path from public.provider_document_scan_jobs j where j.document_version_id=${document.id}::uuid and j.scan_status='PENDING'`;
      expect(job, "scan job created by the upload").toBeTruthy();
      const file = await service.storage.from("provider-qualification").download(job!.path as string);
      const bytes = Buffer.from(await file.data!.arrayBuffer());
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(document.sha256);
      ours.set(job!.id as string, document);
    }
    const workerId = randomUUID();
    const claimed = await service.rpc("claim_provider_document_scan_jobs", { p_worker_id: workerId, p_limit: 4, p_lease_seconds: 120 });
    expect(claimed.error).toBeNull();
    const jobs = claimed.data as Array<{ proof_id: string; lease_token: string; worker_id: string; row_version: number }>;
    expect(jobs.map((job) => job.proof_id).sort(), "exactly this run's uploads are claimed").toEqual([...ours.keys()].sort());
    for (const job of jobs) {
      const completed = await service.rpc("complete_provider_document_scan_job", { p_proof_id: job.proof_id, p_lease_token: job.lease_token, p_worker_id: job.worker_id, p_expected_row_version: job.row_version, p_result: "CLEAN", p_engine_code: "LOCAL_KNOWN_FIXTURE_PDF", p_engine_version: "1.0.0", p_computed_sha256: ours.get(job.proof_id)!.sha256, p_idempotency_key: `ffc-provider-scan-${job.proof_id}` });
      expect(completed.error).toBeNull();
    }

    // 10e. Independent compliance review by admin A (aal2) of each document.
    const reviewer = await sessionClient(adminA.context);
    for (const document of documents) {
      const reviewed = await reviewer.rpc("review_provider_document", { p_document_version_id: document.id, p_status: "VERIFIED", p_rationale: "Revue indépendante de la pièce PDF de test local, sans certification officielle", p_rule_version: "FFC-LOCAL", p_idempotency_key: `ffc-provider-review-${document.id}` });
      expect(reviewed.error, "document review").toBeNull();
    }

    // 10f. The provider submits the exact identity version (UI).
    await page.goto(`/fr/sous-traitant/identite?organizationId=${organizationId}`);
    const submit = page.locator("form").filter({ has: page.locator("input[name=confirmed]") }).first();
    await submit.locator("[name=confirmed]").check();
    await submit.getByRole("button").last().click();
    await expect.poll(async () => (await identity()).submission?.profile_version, { timeout: 30_000 }).toBe(1);

    // 10g. Company decision (governed command), self-approval refused, identity verified in the admin UI.
    let review = (await reviewer.rpc("get_provider_identity_review_context_v1", { p_provider_organization_id: organizationId })).data as { profile_row_version: number; organization_row_version: number; identity_hash: string; company_decision_id: string };
    const decided = await reviewer.rpc("decide_provider_company", { p_provider_organization_id: organizationId, p_company_status: "VERIFIED", p_partner_contract_status: "SIGNED", p_partner_contract_expires_at: new Date(Date.now() + 365 * 86_400_000).toISOString(), p_reason: "Décision indépendante de conformité pour le test local", p_rule_version: "FFC-LOCAL", p_expected_row_version: review.profile_row_version, p_idempotency_key: `ffc-provider-company-${organizationId}` });
    expect(decided.error, "company decision").toBeNull();
    review = (await reviewer.rpc("get_provider_identity_review_context_v1", { p_provider_organization_id: organizationId })).data as typeof review;
    if (!elevated) await elevateBrowserSession(inviteeContext);
    const self = await (await sessionClient(inviteeContext)).rpc("revalidate_provider_identity_v1", { p_provider_organization_id: organizationId, p_expected_organization_row_version: review.organization_row_version, p_expected_profile_row_version: review.profile_row_version, p_expected_identity_hash: review.identity_hash, p_expected_company_decision_id: review.company_decision_id, p_reason: "Auto-validation interdite", p_idempotency_key: randomUUID() });
    expect(self.error?.code, "provider cannot self-approve").toBe("42501");
    const adminReview = await adminA.context.newPage();
    await adminReview.goto(`/fr/administration/providers/${organizationId}/identite`);
    await adminReview.locator("input[name=confirmed]").check();
    await adminReview.locator("textarea[name=reason]").fill("Revue indépendante de la version exacte et des trois PDF de test local. Aucun registre officiel n’est certifié.");
    await adminReview.getByRole("button", { name: "Vérifier l’identité courante", exact: true }).click();
    await expect.poll(async () => (await identity()).currently_verified, { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await sql`select status from public.organizations where id=${organizationId}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("ACTIVE");

    // 10h. Acceptance of the network invitation with the now ACTIVE provider (UI, aal2).
    if (!invitation) {
      // Public sign-up: this sous-traitant was not brought by the franchise.
    } else if (invitation.status !== "SENT") {
      recordGap("Invité sous-traitant qualifié et ACTIVE, mais l'invitation reste QUEUED (aucune origine https) : /rejoindre-reseau ne peut pas l'ouvrir ni l'accepter.");
    } else {
      await page.goto(joinPath);
      await page.getByRole("button", { name: "Ouvrir mon invitation" }).click();
      const accept = page.locator("form").filter({ has: page.locator("select[name=organizationId]") }).first();
      await accept.locator("select[name=organizationId]").selectOption(organizationId);
      await accept.locator("input[name=confirmed]").check();
      await accept.getByRole("button", { name: "Enregistrer mon organisation" }).click();
      await expect.poll(async () => (await sql`select status from public.franchise_network_invitations where id=${invitation!.id}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("REGISTERED");
      const [referral] = await sql`select r.target_organization_id::text, r.prospect_type, r.source_franchise_id::text from public.franchise_network_referrals r where r.invitation_id=${invitation!.id}::uuid`;
      expect(referral).toMatchObject({ target_organization_id: organizationId, prospect_type: "PROVIDER", source_franchise_id: franchiseId });
      const [proof] = await sql`select (select count(*)::int from public.audit_events where organization_id=${organizationId}::uuid and action like 'franchise.network.%') audits, (select count(*)::int from public.event_outbox where organization_id=${organizationId}::uuid and aggregate_id=${invitation!.id}) events`;
      expect(proof!.audits, "acceptance audit").toBeGreaterThan(0);
      expect(proof!.events, "acceptance outbox").toBeGreaterThan(0);
      await expect(page.getByRole("status")).toBeVisible();
    }
    await adminReview.close();
    return { context: inviteeContext, organizationId, userId, address, name: providerName };
  };
  for (const [providerIndex, address] of invited.PROVIDER.entries()) await step(`10. sous-traitant ${providerIndex + 1} : compte, qualification de sa société, acceptation`, async () => {
    const [invitation] = await sql`select id::text, status from public.franchise_network_invitations where lower(contact_email)=${address} and prospect_type='PROVIDER'`;
    expect(invitation, "provider invitation").toBeTruthy();
    networkProviders.push(await onboardProvider({ address, providerName: `Sous-traitant IT ${run}-${providerIndex + 1}`, tag: `${providerIndex}`, activity: "Maintenance informatique et infogérance (test local)", invitation: invitation as unknown as { id: string; status: string } }));
  });

  await commerceSteps({ browser, adminA, adminB, candidateContext, invited, onboardProvider });

  await Promise.all([candidateContext.close(), adminA.context.close(), adminB.context.close(), ...networkProviders.map((item) => item.context.close())]);
});

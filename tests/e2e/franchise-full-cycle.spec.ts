// Global franchise cycle on the local Docker Supabase only (run through
// `node scripts/run-local-spaces-e2e.mjs --franchise-full-cycle`, port 5190).
// UI wherever the screen exists; governed RPCs with the actor's own session
// otherwise; direct SQL only to prepare/clean fixtures (platform roles, cleanup).
// Steps the product cannot perform are recorded as annotations, never simulated.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import postgres from "postgres";
// @ts-expect-error JavaScript helper shared with the other local runners.
import { totp } from "../../scripts/p05-e2e/totp.mjs";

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

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  sql = postgres(env.databaseUrl, { max: 2, prepare: false });
  const [environment] = await sql`select environment from private.admin_execution_environment_v1 where singleton`;
  expect(environment?.environment, "local database must be a DEVELOPMENT environment").toBe("DEVELOPMENT");
});

test.afterAll(async () => {
  if (!sql) return;
  // Fixture housekeeping only (same convention as the existing local runners).
  if (franchiseId) await sql`update public.franchises set status='TERMINATED',updated_at=clock_timestamp(),row_version=row_version+1 where id=${franchiseId}::uuid and status<>'TERMINATED'`;
  if (grantedRoles.length) await sql`delete from public.platform_user_roles where user_id=any(${grantedRoles}::uuid[])`;
  const service = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const id of createdUsers) await service.auth.admin.updateUserById(id, { ban_duration: "876000h", app_metadata: { p05_e2e_fixture: true, p05_e2e_neutralized: true } });
  await sql.end();
  if (gaps.length) console.log(`MANQUES_PRODUIT ${JSON.stringify(gaps)}`);
});

test("franchise IT: candidature, activation, network invitations and money terms", async ({ browser }) => {
  test.setTimeout(600_000);
  const started = new Date();
  // Real mode: the candidate also receives the application acknowledgement and mandate e-mails.
  const candidateEmail = realEmail ? invitee("candidate") : email("candidate");
  const [free] = await sql`select r territory from unnest(${regions}::text[]) r where not exists(select 1 from public.franchises f join public.catalog_libraries l on l.id=f.library_id where l.code='IT' and f.territory_code=r and f.status='ACTIVE') limit 1`;
  const territory = free?.territory as string | undefined;
  expect(territory, "a free IT territory").toBeTruthy();

  const candidateContext = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
  const candidate = await candidateContext.newPage();
  candidate.setDefaultTimeout(30_000);

  await test.step("1. candidature publique /fr/franchise/candidature", async () => {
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
    recordGap("Candidature (soumission, revue, liaison d'organisation) : seule la table franchise_application_events trace l'action ; aucun audit_events ni event_outbox.");
    if (!realEmail) recordGap("L'accusé de réception de candidature et le code privé de mandat partent par l'adaptateur de notifications (Resend/DEMO), pas par Supabase Auth : ils n'arrivent jamais dans Mailpit en local.");
  });

  let candidateOrganizationId = "";
  await test.step("2. compte, organisation et rattachement par le candidat (inscription réelle, OTP Mailpit)", async () => {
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
  await test.step("3. revue admin : société, pièces, proposition de mandat", async () => {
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
  await test.step("4. code privé : rotation gouvernée (l'e-mail n'est pas lisible localement)", async () => {
    const client = await sessionClient(adminA.context);
    const rotated = await client.rpc("rotate_franchise_application_invitation_code", { p_application_id: applicationId, p_token_hash: createHash("sha256").update(code, "utf8").digest("hex"), p_reason: "Code transmis hors e-mail pour le test local", p_idempotency_key: randomUUID() });
    expect(rotated.error, "rotation").toBeNull();
  });

  await test.step("5. double validation : l'administrateur B approuve le mandat", async () => {
    const page = await adminB.context.newPage();
    const card = await applicationCard(page, candidateEmail);
    const approve = card.locator("details").filter({ has: page.getByText("Approbation centrale du mandat") }).first();
    await expect(approve).toHaveAttribute("open", "");
    await approve.locator("textarea[name=reason], input[name=reason]").fill("Approbation indépendante du mandat IT");
    await approve.getByRole("button", { name: "Approuver le mandat" }).click();
    await expect.poll(async () => (await sql`select r.status from public.franchise_approval_requests r where r.franchise_id=${franchiseId}::uuid order by r.requested_at desc limit 1`)[0]?.status, { timeout: 30_000 }).toBe("APPROVED");
  });

  await test.step("6. activation par le candidat (MFA, mode démo non contractuel)", async () => {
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

  const invited = { PROVIDER: [invitee("provider1"), invitee("provider2")], CLIENT: [invitee("client1"), invitee("client2")] } as const;
  await test.step("7. le franchisé invite deux sous-traitants et deux clients", async () => {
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
    expect(events!.n, "one Outbox event per invitation").toBe(4);
  });

  await test.step(realEmail ? "8. livraison réelle des invitations par le consommateur Outbox (Resend)" : "8. invitations en attente de livraison (QUEUED) : limite locale constatée", async () => {
    const addresses = [...invited.PROVIDER, ...invited.CLIENT];
    if (realEmail) {
      // The governed Outbox consumer route, exactly as the dispatcher calls it.
      const events = await sql`select o.id::text, o.event_type, o.aggregate_id::text, o.occurred_at, o.correlation_id::text, o.payload
        from public.event_outbox o join public.franchise_network_invitations i on i.id::text=o.aggregate_id::text
        where o.event_type='FranchiseNetworkInvitationRequestedV1' and lower(i.contact_email)=any(${addresses}::text[]) order by o.id`;
      expect(events.length).toBe(4);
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
        expect(sent.every((row) => row.status === "SENT" && row.delivery_mode === "EXTERNAL" && String(row.provider_message_id ?? "").length > 2), "4 invitations really sent through Resend").toBe(true);
        recordGap("Invitations réseau envoyées réellement (SENT) : l'acceptation par les invités sur /rejoindre-reseau n'est pas encore enchaînée par ce test.");
      } else {
        expect(sent.every((row) => row.status === "QUEUED")).toBe(true);
        recordGap("Envoi réel : accusé de candidature et e-mails de mandat partis par Resend ; les 4 invitations réseau restent QUEUED faute d'origine https (FULL_CYCLE_PUBLIC_ORIGIN, tunnel vers le port 5190).");
      }
    } else {
      const rows = await sql`select status from public.franchise_network_invitations where lower(contact_email)=any(${addresses}::text[])`;
      expect(rows.every((row) => row.status === "QUEUED")).toBe(true);
      recordGap("Invitations réseau : le consommateur Outbox (invitation-consumer.ts) refuse toute origine non https (FRANCHISE_NETWORK_ORIGIN_INVALID) et l'ouverture exige le statut SENT ; en local http aucune invitation ne part, et aucun invité ne peut l'accepter sur /rejoindre-reseau.");
    }
    recordGap("Demande client, devis du réseau, contrat, mission, réception et notation ne peuvent donc pas être enchaînés sur les invités de ce franchisé ; la bibliothèque IT locale n'a en outre aucune version publiée de services (statut DRAFT).");
    recordGap("Paiements : MISSION_RECEIPT (record_provider_commission_receipt) est réservé au service_role, sans appelant ; aucune passerelle DEMO/sandbox pour payer une facture de commission ; une commission n'alimente pas le P&L franchise (post_franchise_pnl_entry refuse REVENUE, seule la consommation de crédits produit un revenu) ; une clôture n'est possible qu'après la fin de la période.");
  });

  await test.step("9. relevé franchise : conditions économiques versionnées en unités mineures", async () => {
    const [terms] = await sql`select f.franchise_type, m.entry_fee_minor::text, m.franchisee_share_bps, m.neoxa_share_bps, m.matricia_share_bps, m.distribution_basis, r.franchise_type rule_type, r.version rule_version
      from public.franchises f join public.franchise_mandate_versions m on m.id=f.current_mandate_version_id join public.franchise_economic_rule_versions r on r.id=m.economic_rule_version_id where f.id=${franchiseId}::uuid`;
    expect(terms).toMatchObject({ franchise_type: "IT", entry_fee_minor: "0", franchisee_share_bps: 5000, neoxa_share_bps: 5000, matricia_share_bps: 0, distribution_basis: "DISTRIBUTABLE_PROFIT", rule_type: "IT" });
    await candidate.goto(`/fr/franchise/finance?organizationId=${candidateOrganizationId}&franchiseId=${franchiseId}`);
    await expect(candidate.locator("body")).not.toContainText("MANDATE_REQUIRED");
  });

  await test.step("10. l'invité sous-traitant crée son compte et sa société prestataire", async () => {
    const address = invited.PROVIDER[0];
    const [invitation] = await sql`select id::text, status from public.franchise_network_invitations where lower(contact_email)=${address} and prospect_type='PROVIDER'`;
    expect(invitation, "provider invitation").toBeTruthy();
    const inviteeContext = await browser.newContext({ locale: "fr-MA", timezoneId: "Africa/Casablanca" });
    const page = await inviteeContext.newPage();
    page.setDefaultTimeout(30_000);
    // Real sign-up with the invited address (Supabase Auth OTP read in the local Mailpit).
    const userId = await registerViaUi(page, address);
    // Same destination as the invitation page's own "create my organisation" link.
    const providerOrganizationId = await createOrganizationViaUi(page, `Sous-traitant IT ${run}`, "PROVIDER_OWNER");
    const [owner] = await sql`select o.status, private.has_org_role(o.id, array['PROVIDER_OWNER'], ${userId}::uuid) owner from public.organizations o where o.id=${providerOrganizationId}::uuid`;
    expect(owner).toMatchObject({ status: "PENDING", owner: true });
    if (invitation!.status === "SENT") {
      await elevateBrowserSession(inviteeContext);
      const token = createHmac("sha256", env.appKey).update(`matricia.franchise.network.invitation.v1:${invitation!.id}`).digest("base64url");
      await page.goto(`/fr/rejoindre-reseau?${new URLSearchParams({ invitationId: invitation!.id, token })}`);
      await page.getByRole("button", { name: "Ouvrir mon invitation" }).click();
      await expect.poll(async () => (await sql`select status from public.franchise_network_invitations where id=${invitation!.id}::uuid`)[0]?.status, { timeout: 30_000 }).toBe("OPENED");
      // A PENDING provider is not offered: the page sends the invitee back to provider onboarding.
      await expect(page.locator("a[href*='role=fournisseur']")).toBeVisible();
    } else {
      recordGap("Invité sous-traitant : compte et société prestataire créés, mais l'invitation reste QUEUED (pas d'origine https) ; /rejoindre-reseau ne peut pas l'ouvrir.");
    }
    recordGap("Invité sous-traitant : l'acceptation (accept_franchise_network_invitation_v1) n'accepte qu'une organisation ACTIVE ; une société prestataire ne devient ACTIVE qu'après la qualification complète (revue société VERIFIED, identifiants ICE/IF/RC, pièces d'identité scannées, revalidate_provider_identity_v1 par un admin aal2), non enchaînée par ce test.");
    await inviteeContext.close();
  });

  await Promise.all([candidateContext.close(), adminA.context.close(), adminB.context.close()]);
});

import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { z } from "zod";
import { hasPlatformRole,loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { sumMoneyByCurrency,type AdminProviderDashboard } from "./model";

const id = z.string().uuid();
const money = z.union([z.string().regex(/^\d+$/u), z.number().int().nonnegative()]).transform((value): string => String(value));
const matchProfile = z.object({ provider_organization_id: id, financial_status: z.string(), quality_status: z.string() });
const profile = z.object({ provider_organization_id: id, company_status: z.string(), overall_status: z.string(), partner_contract_status: z.string(), row_version: z.number().int().positive(), review_requested_at: z.string().nullable().optional(), updated_at: z.string().nullable().optional() });
const service = z.object({ id, provider_organization_id: id, service_id: id, request_status: z.string() });
const reviewDeadline = z.object({ provider_organization_id: id, review_started_at: z.string(), review_due_at: z.string() });
const reviewSlaPolicy = z.object({ business_days: z.number().int().min(1).max(30), warning_percent: z.number().int().min(50).max(95), version: z.number().int().positive().optional(), holidays: z.array(z.string()).optional() });
const qualification = z.object({ id, provider_service_id: id, row_version: z.number().int().positive(), current_decision_id: id.nullable() });
const decision = z.object({ id, status: z.string() });
const catalogService = z.object({ id, code: z.string() });
const serviceVersionName = z.object({ service_id: id, version: z.number().int(), name_fr: z.string(), name_ar: z.string().nullable() });
const document = z.object({ id, provider_organization_id: id, family_id: id, version_number: z.number().int().positive(), status: z.string(), expires_on: z.string().nullable(), storage_object_path: z.string().optional() });
const family = z.object({ id, document_kind: z.string(), code: z.string() });
const statement = z.object({ id, provider_organization_id: id, statement_number: z.string(), period_start: z.string(), period_end: z.string(), currency: z.string(), total_minor: money });
const invoice = z.object({ id, provider_organization_id: id, statement_id: id, invoice_number: z.string(), currency: z.string(), total_minor: money, paid_minor: money, outstanding_minor: money, credited_minor: money.optional(), payment_status: z.string(), due_on: z.string() });
const payment = z.object({ id, provider_organization_id: id, payment_reference: z.string(), currency: z.string(), amount_minor: money, paid_on: z.string() });
const allocation = z.object({ payment_id: id, amount_minor: money });
const account = z.object({ id, organization_id: id, code: z.string(), currency: z.string() });
const creditNote = z.object({ id, provider_organization_id: id, invoice_id: id, credit_number: z.string(), currency: z.string(), total_minor: money, issued_on: z.string() });
const paymentPlan = z.object({ id, provider_organization_id: id, invoice_id: id, reason: z.string() });
const paymentPlanDecision = z.object({ plan_id: id, decision_version: z.number().int().positive(), status: z.string() });
const collectionCase = z.object({ id, provider_organization_id: id, invoice_id: id, reason: z.string() });
const collectionDecision = z.object({ case_id: id, decision_version: z.number().int().positive(), status: z.string() });
const eligibility = z.object({
  eligible: z.boolean(),
  reasons: z.array(z.string()),
  qualification_status: z.string(),
  decision_version: z.number().int().positive().nullable().optional(),
  rule_version: z.string().nullable().optional(),
  checked_at: z.string().nullable().optional(),
});
const supervisionNames = z.object({
  organizations: z.array(z.object({ id, display_name: z.string().min(1) })).optional(),
}).passthrough();

type Result = { status: "success"; dashboard: AdminProviderDashboard } | { status: "error"; reason: "UNAUTHENTICATED" | "MFA_REQUIRED" | "FORBIDDEN" | "QUERY_FAILED" | "INVALID_RESPONSE" };
type QueryResult<T> = { status: "ok"; data: T } | { status: "error"; reason: "QUERY_FAILED" | "INVALID_RESPONSE" };


function uniqueIds(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function fallbackName(): string {
  return "Organisation";
}

function fallbackServiceCode(): string {
  return "SERVICE";
}

function toMinor(value: string | number): string {
  return String(value);
}

/**
 * PostgREST receives `in.(...)` filters in the request URL: a fixed item count
 * (250 UUIDs, or long storage paths) exceeded the gateway URI limit ("URI too long")
 * and made the whole providers panel unavailable. Chunks are bounded by encoded length.
 */
export function boundedFilterChunks(values: readonly string[], maxEncodedLength = 3000, maxItems = 100): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let length = 0;
  for (const value of values) {
    const encoded = encodeURIComponent(value).length + 3;
    if (current.length && (current.length >= maxItems || length + encoded > maxEncodedLength)) { chunks.push(current); current = []; length = 0; }
    current.push(value);
    length += encoded;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

async function readRows<T>(schema: z.ZodType<T>, result: { data: unknown; error: unknown }): Promise<QueryResult<T>> {
  if (result.error) return { status: "error", reason: "QUERY_FAILED" };
  const parsed = schema.safeParse(result.data);
  return parsed.success ? { status: "ok", data: parsed.data } : { status: "error", reason: "INVALID_RESPONSE" };
}

function eligibilityFrom(data: unknown, qualificationStatus: string) {
  const payload = typeof data === "string" ? (() => { try { return JSON.parse(data) as unknown; } catch { return null; } })() : data;
  const parsed = eligibility.safeParse(payload);
  return parsed.success
    ? parsed.data
    : { eligible: false, reasons: ["ELIGIBILITY_UNAVAILABLE"], qualification_status: qualificationStatus, decision_version: null, rule_version: null, checked_at: null };
}

const providerRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "COMPLIANCE_MANAGER", "FINANCE_MANAGER", "READ_ONLY_AUDITOR"] as const;

/** What each lighter read needs. The full read also computes qualifications, documents, controls and rights of every company. */
const READ_TABLES = {
  names: new Set(["provider_profiles"]),
  money: new Set(["provider_profiles", "provider_invoice_balances", "provider_payments", "provider_payment_allocations", "provider_credit_notes"]),
} as const;
type MoneyResult = { status: "success"; dashboard: Pick<AdminProviderDashboard, "invoices" | "payments" | "creditNotes" | "limitsReached"> } | Extract<Result, { status: "error" }>;

/** Names only, for a choice list. */
export async function loadAdminProviderNames(): Promise<{ status: "success"; providers: Array<{ id: string; name: string }> } | Extract<Result, { status: "error" }>> {
  const result = await readProviders(undefined, "names");
  return result.status === "error" ? result : { status: "success", providers: result.dashboard.providers.map((item) => ({ id: item.organizationId, name: item.organizationName })) };
}

/** Invoices, payments and credit notes of every company, without their qualifications and documents. */
export async function loadAdminProviderMoney(): Promise<MoneyResult> {
  const result = await readProviders(undefined, "money");
  if (result.status === "error") return result;
  const { invoices, payments, creditNotes, limitsReached } = result.dashboard;
  return { status: "success", dashboard: { invoices, payments, creditNotes, limitsReached } };
}

export async function loadAdminProviders(organizationId?: string): Promise<Result> {
  return readProviders(organizationId, "all");
}

async function readProviders(organizationId: string | undefined, scope: "all" | keyof typeof READ_TABLES): Promise<Result> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return { status: "error", reason: access.reason };
  if (!hasPlatformRole(access.roles, providerRoles)) return { status: "error", reason: "FORBIDDEN" };
  if (!access.requirementSatisfied) return { status: "error", reason: "MFA_REQUIRED" };
  const client = access.client;
  const roleSet = new Set([...access.roles].filter((role) => providerRoles.includes(role as (typeof providerRoles)[number])));
  const central = roleSet.has("SUPER_ADMIN") || roleSet.has("MATRICIA_ADMIN");
  const readOnly = roleSet.has("READ_ONLY_AUDITOR") && [...roleSet].every((role) => role === "READ_ONLY_AUDITOR");
  const canQualification = !readOnly && (central || roleSet.has("COMPLIANCE_MANAGER"));
  const canFinance = !readOnly && (central || roleSet.has("FINANCE_MANAGER"));

  async function allRows(table:string,columns:string,order:string,ascending=false,filter?:{column:string;ids:string[]}){
    if(scope!=="all"&&!READ_TABLES[scope].has(table))return{data:[],error:null};
    const rows:unknown[]=[];
    for(let offset=0;offset<2000;offset+=500){
      let query=client.from(table).select(columns).order(order,{ascending});
      const tie=table==="provider_profiles"||table==="provider_match_profiles"?"provider_organization_id":table==="provider_document_scan_jobs"?"storage_object_path":"id";if(order!==tie)query=query.order(tie);
      if(filter)query=query.in(filter.column,filter.ids);
      const result=await query.range(offset,offset+499);
      if(result.error||!Array.isArray(result.data))return{data:null,error:result.error??{code:"INVALID_RESPONSE"}};
      rows.push(...result.data);if(result.data.length<500)return{data:rows,error:null};
    }
    return{data:null,error:{code:"ADMIN_BOUNDED_EXPORT_JOB_REQUIRED"}};
  }
  async function byIds(table:string,columns:string,column:string,values:string[]){const rows:unknown[]=[];for(const ids of boundedFilterChunks(values)){const result=await allRows(table,columns,table==="provider_document_scan_jobs"?"storage_object_path":"id",true,{column,ids});if(result.error)return result;rows.push(...(result.data??[]));}return{data:rows,error:null};}
  // One company's file reads that company's rows only; the full read stays for the pages that compare them all.
  const ofProvider = organizationId ? { column: "provider_organization_id", ids: [organizationId] } : undefined;
  const inOrganization = organizationId ? { column: "organization_id", ids: [organizationId] } : undefined;
  const [profilesResult, servicesResult, documentsResult, statementsResult, invoicesResult, paymentsResult, allocationsResult, accountsResult, creditNotesResult, plansResult, planDecisionsResult, casesResult, caseDecisionsResult, matchProfilesResult] = await Promise.all([
    allRows("provider_profiles","provider_organization_id,company_status,overall_status,partner_contract_status,row_version,review_requested_at,updated_at","updated_at",false,ofProvider),
    allRows("provider_services","id,provider_organization_id,service_id,request_status","updated_at",false,ofProvider),
    allRows("provider_document_versions","id,provider_organization_id,family_id,version_number,status,expires_on,storage_object_path","created_at",false,ofProvider),
    allRows("provider_statements","id,provider_organization_id,statement_number,period_start,period_end,currency,total_minor","issued_at",false,ofProvider),
    allRows("provider_invoice_balances","id,provider_organization_id,statement_id,invoice_number,currency,total_minor,paid_minor,outstanding_minor,credited_minor,payment_status,due_on","due_on",false,ofProvider),
    allRows("provider_payments","id,provider_organization_id,payment_reference,currency,amount_minor,paid_on","paid_on",false,ofProvider),
    allRows("provider_payment_allocations","payment_id,amount_minor","created_at",false,ofProvider),
    allRows("financial_accounts","id,organization_id,code,currency","code",true,inOrganization),
    allRows("provider_credit_notes","id,provider_organization_id,invoice_id,credit_number,currency,total_minor,issued_on","issued_on",false,ofProvider),
    allRows("provider_payment_plans","id,provider_organization_id,invoice_id,reason","created_at",false,ofProvider),
    allRows("provider_payment_plan_decisions","plan_id,decision_version,status","decision_version",false,ofProvider),
    allRows("provider_collection_cases","id,provider_organization_id,invoice_id,reason","opened_at",false,ofProvider),
    allRows("provider_collection_case_decisions","case_id,decision_version,status","decision_version",false,ofProvider),
    allRows("provider_match_profiles","provider_organization_id,financial_status,quality_status","provider_organization_id",true,ofProvider),
  ]);

  const profiles = await readRows(z.array(profile), profilesResult);
  // Échéances de revue en jours ouvrés : calculées par la base ; en cas d'échec aucun indicateur n'est inventé.
  const [deadlinesResult, reviewSlaResult] = scope === "all" ? await Promise.all([client.rpc("list_provider_review_deadlines_v1"), client.rpc("get_provider_review_sla_v1")]) : [{ data: [], error: null }, { data: null, error: null }];
  const deadlineRows = deadlinesResult.error ? null : z.array(reviewDeadline).safeParse(deadlinesResult.data);
  const dueByOrganization = new Map((deadlineRows?.success ? deadlineRows.data : []).map((row) => [row.provider_organization_id, row.review_due_at] as const));
  const slaRow = reviewSlaResult.error ? null : reviewSlaPolicy.safeParse(reviewSlaResult.data);
  const reviewSla = slaRow?.success ? { businessDays: slaRow.data.business_days, warningPercent: slaRow.data.warning_percent, version: slaRow.data.version, holidays: slaRow.data.holidays } : null;
  const services = await readRows(z.array(service), servicesResult);
  const documents = await readRows(z.array(document), documentsResult);
  const statements = await readRows(z.array(statement), statementsResult);
  const invoices = await readRows(z.array(invoice), invoicesResult);
  const payments = await readRows(z.array(payment), paymentsResult);
  const allocations = await readRows(z.array(allocation), allocationsResult);
  const accounts = await readRows(z.array(account), accountsResult);
  const creditNotes = await readRows(z.array(creditNote), creditNotesResult);
  const plans = await readRows(z.array(paymentPlan), plansResult);
  const planDecisions = await readRows(z.array(paymentPlanDecision), planDecisionsResult);
  const cases = await readRows(z.array(collectionCase), casesResult);
  const caseDecisions = await readRows(z.array(collectionDecision), caseDecisionsResult);
  const matchProfiles = await readRows(z.array(matchProfile), matchProfilesResult);
  if (matchProfiles.status !== "ok") return matchProfiles;
  const restrictionByProvider = new Map(matchProfiles.data.map((item) => [item.provider_organization_id, item] as const));
  const parsed = [profiles, services, documents, statements, invoices, payments, allocations, accounts, creditNotes, plans, planDecisions, cases, caseDecisions];
  const failed = parsed.find((item) => item.status === "error");
  if (failed && failed.status === "error") return failed;
  if (profiles.status !== "ok" || services.status !== "ok" || documents.status !== "ok" || statements.status !== "ok" || invoices.status !== "ok" || payments.status !== "ok" || allocations.status !== "ok" || accounts.status !== "ok" || creditNotes.status !== "ok" || plans.status !== "ok" || planDecisions.status !== "ok" || cases.status !== "ok" || caseDecisions.status !== "ok") return { status: "error", reason: "INVALID_RESPONSE" };

  const serviceIds = uniqueIds(services.data.map((item) => item.service_id));
  const serviceRowIds = uniqueIds(services.data.map((item) => item.id));
  const familyIds = uniqueIds(documents.data.map((item) => item.family_id));
  const [scans, catalogResult, serviceNameResult, qualificationResult, familyResult, supervisionResult] = await Promise.all([
    documents.data.length ? byIds("provider_document_scan_jobs","storage_object_path,scan_status","storage_object_path",documents.data.flatMap((item)=>item.storage_object_path?[item.storage_object_path]:[])) : Promise.resolve({ data: [] as unknown[], error: null }),
    serviceIds.length ? byIds("catalog_services","id,code","id",serviceIds) : Promise.resolve({ data: [], error: null }),
    serviceIds.length ? byIds("catalog_service_versions","service_id,version,name_fr,name_ar","service_id",serviceIds) : Promise.resolve({ data: [], error: null }),
    serviceRowIds.length ? byIds("provider_qualifications","id,provider_service_id,row_version,current_decision_id","provider_service_id",serviceRowIds) : Promise.resolve({ data: [], error: null }),
    familyIds.length ? byIds("provider_document_families","id,document_kind,code","id",familyIds) : Promise.resolve({ data: [], error: null }),
    client.rpc("list_admin_provider_organization_names_v1", {p_organization_ids:profiles.data.map((item)=>item.provider_organization_id)}),
  ]);
  const scanRows = z.array(z.object({storage_object_path:z.string(),scan_status:z.string()})).safeParse(scans.data);
  const scanByDocument = new Map(!scans.error && scanRows.success ? scanRows.data.map((row) => [row.storage_object_path,row.scan_status] as const) : []);

  const catalog = catalogResult.error ? { status: "ok" as const, data: [] as z.infer<typeof catalogService>[] } : await readRows(z.array(catalogService), catalogResult);
  const qualifications = await readRows(z.array(qualification), qualificationResult);
  const families = await readRows(z.array(family), familyResult);
  if (catalog.status === "error") return catalog;
  if (qualifications.status === "error") return qualifications;
  if (families.status === "error") return families;

  const decisionIds = uniqueIds(qualifications.data.map((item) => item.current_decision_id).filter((value): value is string => value !== null));
  const decisionsResult = decisionIds.length
    ? await byIds("provider_qualification_decisions","id,status","id",decisionIds)
    : { data: [], error: null };
  const decisions = await readRows(z.array(decision), decisionsResult);
  if (decisions.status === "error") return decisions;

  const names = new Map<string, string>();
  if (!supervisionResult.error) {
    const projection = supervisionNames.safeParse(supervisionResult.data);
    if (projection.success) {
      for (const organization of projection.data.organizations ?? []) names.set(organization.id, organization.display_name);
    }
  }
  const name = (organizationId: string) => names.get(organizationId) ?? fallbackName();
  const catalogById = new Map(catalog.data.map((item) => [item.id, item.code]));
  // A display aid only: without a readable name the screens keep the code.
  const nameRows = serviceNameResult.error ? null : z.array(serviceVersionName).safeParse(serviceNameResult.data);
  const serviceNames = new Map((nameRows?.success ? [...nameRows.data].sort((left, right) => left.version - right.version) : []).map((item) => [item.service_id, { fr: item.name_fr, ar: item.name_ar ?? item.name_fr }] as const));
  const qualificationByService = new Map(qualifications.data.map((item) => [item.provider_service_id, item]));
  const decisionById = new Map(decisions.data.map((item) => [item.id, item.status]));
  const familyById = new Map(families.data.map((item) => [item.id, item]));

  // One grouped read per hundred rows. A missing or refused entry stays unavailable, row by row.
  async function grouped(name: string, parameter: string, ids: readonly string[]) {
    const chunks = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, index * 100 + 100));
    const responses = await Promise.all(chunks.map((chunk) => client.rpc(name, { [parameter]: chunk })));
    return new Map(responses.flatMap((response) => {
      const parsed = z.record(z.string(), z.unknown()).safeParse(response.data);
      return response.error || !parsed.success ? [] : Object.entries(parsed.data);
    }));
  }
  const eligibilityByService = await grouped("list_provider_service_eligibilities_v1", "p_provider_service_ids", serviceRowIds);
  const allocatedByPayment = new Map<string, bigint>();
  for (const item of allocations.data) allocatedByPayment.set(item.payment_id, (allocatedByPayment.get(item.payment_id) ?? BigInt(0)) + BigInt(toMinor(item.amount_minor)));
  if (payments.data.some((item) => (allocatedByPayment.get(item.id) ?? BigInt(0)) > BigInt(toMinor(item.amount_minor)))) return { status: "error", reason: "INVALID_RESPONSE" };

  const pendingIntentSchema=z.array(z.object({id,reference:z.string(),amount_minor:money,currency:z.string(),scan_status:z.string(),expired:z.boolean(),status:z.string()}));
  const intentsByProvider = canFinance && scope === "all" ? await grouped("list_providers_billing_intents_v1", "p_provider_organization_ids", profiles.data.map((item) => item.provider_organization_id)) : new Map<string, unknown>();
  const pendingResults = canFinance && scope === "all" ? profiles.data.map((profile) => {
    const parsed = pendingIntentSchema.safeParse(intentsByProvider.get(profile.provider_organization_id));
    return !parsed.success ? null : parsed.data.map((item) => ({ id: item.id, providerName: name(profile.provider_organization_id), reference: item.reference, amountMinor: item.amount_minor, currency: item.currency, scanStatus: item.scan_status, expired: item.expired, status: item.status }));
  }) : [];
  const pendingBillingIntents=pendingResults.flatMap((rows)=>rows??[]);
  const billingIntentsUnavailable=pendingResults.some((rows)=>rows===null);
  const mappedInvoices = invoices.data.map((item) => ({ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), statementId: item.statement_id, number: item.invoice_number, currency: item.currency, totalMinor: toMinor(item.total_minor), paidMinor: toMinor(item.paid_minor), outstandingMinor: toMinor(item.outstanding_minor), creditedMinor: toMinor(item.credited_minor ?? "0"), paymentStatus: item.payment_status, dueOn: item.due_on }));
  const mappedPayments = payments.data.map((item) => {
    const allocated = allocatedByPayment.get(item.id) ?? BigInt(0);
    const amount = BigInt(toMinor(item.amount_minor));
    return { id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), reference: item.payment_reference, currency: item.currency, amountMinor: toMinor(item.amount_minor), allocatedMinor: allocated.toString(), unallocatedMinor: (amount - allocated).toString(), paidOn: item.paid_on };
  });
  const limitsReached:string[]=[];

  const invoiceNumber = (invoiceId: string) => mappedInvoices.find((item) => item.id === invoiceId)?.number ?? "Facture";
  const latestStatus = <T extends { status: string }>(rows: T[], key: (row: T) => string) => {
    const chosen = new Map<string, { version: number; status: string }>();
    for (const row of rows) {
      const id = key(row);
      const version = "decision_version" in row && typeof (row as { decision_version?: unknown }).decision_version === "number" ? (row as { decision_version: number }).decision_version : 0;
      const current = chosen.get(id);
      if (!current || version > current.version) chosen.set(id, { version, status: row.status });
    }
    return chosen;
  };
  const planStatus = latestStatus(planDecisions.data, (row) => row.plan_id);
  const caseStatus = latestStatus(caseDecisions.data, (row) => row.case_id);

  return {
    status: "success",
    dashboard: {
      testAccounts: await loadTestAccounts(),
      capabilities: { qualificationDecision: canQualification, financeAction: canFinance, readOnly, reviewSlaEdit: !readOnly && central },
      loadedAt: new Date().toISOString(),
      reviewSla,
      providers: profiles.data.map((item) => ({ organizationId: item.provider_organization_id, organizationName: name(item.provider_organization_id), companyStatus: item.company_status, overallStatus: item.overall_status, partnerContractStatus: item.partner_contract_status, rowVersion: item.row_version, reviewRequestedAt: item.review_requested_at ?? item.updated_at ?? null, reviewDueAt: dueByOrganization.get(item.provider_organization_id) ?? null, financialStatus: restrictionByProvider.get(item.provider_organization_id)?.financial_status ?? null, qualityStatus: restrictionByProvider.get(item.provider_organization_id)?.quality_status ?? null })),
      services: services.data.map((item) => {
        const qualificationRow = qualificationByService.get(item.id) ?? null;
        const localStatus = qualificationRow?.current_decision_id ? decisionById.get(qualificationRow.current_decision_id) ?? "NOT_REQUESTED" : "NOT_REQUESTED";
        const eligibilityRow = eligibilityFrom(eligibilityByService.get(item.id) ?? null, localStatus);
        return {
          id: item.id,
          providerOrganizationId: item.provider_organization_id,
          providerName: name(item.provider_organization_id),
          serviceId: item.service_id,
          serviceCode: catalogById.get(item.service_id) ?? fallbackServiceCode(),
          serviceName: serviceNames.get(item.service_id) ?? null,
          requestStatus: item.request_status,
          qualificationId: qualificationRow?.id ?? null,
          qualificationRowVersion: qualificationRow?.row_version ?? null,
          qualificationStatus: eligibilityRow.qualification_status,
          eligible: eligibilityRow.eligible,
          eligibilityReasons: eligibilityRow.reasons,
          decisionVersion: eligibilityRow.decision_version ?? null,
          ruleVersion: eligibilityRow.rule_version ?? null,
          checkedAt: eligibilityRow.checked_at ?? null,
        };
      }),
      pendingBillingIntents,
      billingIntentsUnavailable,
      documents: documents.data.flatMap((item) => {
        const familyRow = familyById.get(item.family_id);
        return familyRow ? [{ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), kind: familyRow.document_kind, code: familyRow.code, version: item.version_number, status: item.status, expiresOn: item.expires_on, scanStatus: scanByDocument.get(item.storage_object_path ?? "") ?? "UNKNOWN" }] : [];
      }),
      statements: statements.data.map((item) => ({ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), number: item.statement_number, periodStart: item.period_start, periodEnd: item.period_end, currency: item.currency, totalMinor: toMinor(item.total_minor) })),
      invoices: mappedInvoices,
      payments: mappedPayments,
      accounts: accounts.data.map((item) => ({ id: item.id, providerOrganizationId: item.organization_id, code: item.code, currency: item.currency })),
      creditNotes: creditNotes.data.map((item) => ({ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), invoiceId: item.invoice_id, invoiceNumber: invoiceNumber(item.invoice_id), number: item.credit_number, currency: item.currency, totalMinor: toMinor(item.total_minor), issuedOn: item.issued_on })),
      paymentPlans: plans.data.map((item) => ({ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), invoiceId: item.invoice_id, invoiceNumber: invoiceNumber(item.invoice_id), status: planStatus.get(item.id)?.status ?? "REQUESTED", reason: item.reason })),
      collectionCases: cases.data.map((item) => ({ id: item.id, providerOrganizationId: item.provider_organization_id, providerName: name(item.provider_organization_id), invoiceId: item.invoice_id, invoiceNumber: invoiceNumber(item.invoice_id), status: caseStatus.get(item.id)?.status ?? "OPEN", reason: item.reason })),
      totalsByCurrency: sumMoneyByCurrency(mappedInvoices, mappedPayments),
      limitsReached,
    },
  };
}

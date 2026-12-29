import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import {
  corePotCancellationSchema,
  corePotClosureSchema,
  corePotConfirmationSchema,
  corePotExpenseSchema,
  corePotPaymentSchema,
  corePotWorkspaceSchema,
  corePotWriteRoles,
  ingestPlatformCorePotSourceOutputSchema,
  ingestPlatformCorePotSourceSchema,
  openCorePotBookSchema,
  type AdminCorePotErrorReason,
  type AdminCorePotResult,
  type CorePotWorkspace,
} from "./model";

type RpcError = { code?: string; message?: string };
type RpcClient = { rpc: (name: string, params: Record<string, unknown>) => PromiseLike<{ data: unknown; error: RpcError | null }> };

const namedRefusals: ReadonlyArray<readonly [string, AdminCorePotErrorReason]> = [
  ["INSUFFICIENT_PLATFORM_CORE_POT_BALANCE", "INSUFFICIENT_BALANCE"],
  ["PLATFORM_CORE_INDEPENDENT_REVIEW_REQUIRED", "SECOND_PERSON_REQUIRED"],
  ["CORE_POT_CORRECTIVE_CLOSE_REQUIRED", "CLOSE_FIRST"],
  ["CORE_POT_CUTOFF_EXCLUDES_ENTRIES", "CHANGED_SINCE_DISPLAY"],
  ["CORE_POT_PERIOD_OVERLAP", "PERIOD_OVERLAP"],
  ["INVALID_PLATFORM_CORE_POT_CLOSURE", "INVALID_PERIOD"],
];

function mapError(error: RpcError): AdminCorePotErrorReason {
  const named = namedRefusals.find(([marker]) => error.message?.includes(marker));
  if (named) return named[1];
  if (error.code === "42501") return "FORBIDDEN";
  if (error.code === "22023") return "INVALID_INPUT";
  if (["22000", "23505", "23514", "40001", "PT409", "55000"].includes(error.code ?? "")) return "CONFLICT";
  return "UNAVAILABLE";
}

async function writer(): Promise<AdminCorePotResult<RpcClient>> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") {
    return { status: "error", reason: access.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : access.reason === "INVALID_RESPONSE" ? "INVALID_RESPONSE" : "UNAVAILABLE" };
  }
  if (!hasPlatformRole(access.roles, corePotWriteRoles)) return { status: "error", reason: "FORBIDDEN" };
  if (!access.requirementSatisfied) return { status: "error", reason: "MFA_REQUIRED" };
  return { status: "success", value: access.client as unknown as RpcClient };
}

/** Validates the input, checks the finance role and second factor, then runs one database command. */
async function command<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  name: string,
  params: (value: z.infer<Schema>) => Record<string, unknown>,
): Promise<AdminCorePotResult<null>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "INVALID_INPUT" };
  const access = await writer();
  if (access.status === "error") return access;
  const response = await access.value.rpc(name, params(parsed.data));
  if (response.error) return { status: "error", reason: mapError(response.error) };
  return { status: "success", value: null };
}

export async function loadAdminCorePotWorkspace(client: unknown, bookId: string | null): Promise<AdminCorePotResult<CorePotWorkspace>> {
  const response = await (client as RpcClient).rpc("platform_core_pot_workspace_v1", { p_book_id: bookId });
  if (response.error) return { status: "error", reason: mapError(response.error) };
  const output = corePotWorkspaceSchema.safeParse(response.data);
  return output.success ? { status: "success", value: output.data } : { status: "error", reason: "INVALID_RESPONSE" };
}

export async function openAdminCorePotBook(input: unknown) {
  return command(openCorePotBookSchema, input, "open_platform_core_pot_book", (value) => ({
    p_audit_organization_id: value.organizationId,
    p_currency: "MAD",
    p_rule_version_id: value.ruleVersionId,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  }));
}

export async function recordAdminCorePotExpense(input: unknown) {
  return command(corePotExpenseSchema, input, "record_platform_core_pot_expense_v1", (value) => ({
    p_book_id: value.bookId,
    p_category: value.category,
    p_amount_minor: value.amountMinor,
    p_spent_on: value.spentOn,
    p_reason: value.reason,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  }));
}

export async function closeAdminCorePotPeriod(input: unknown) {
  return command(corePotClosureSchema, input, "close_platform_core_pot_period", (value) => ({
    p_book_id: value.bookId,
    p_period_start: value.periodStart,
    p_period_end: value.periodEnd,
    p_rule_version_id: value.ruleVersionId,
    p_entry_cutoff_at: value.cutoffAt,
    p_reason: value.reason,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  }));
}

export async function prepareAdminCorePotPayment(input: unknown) {
  return command(corePotPaymentSchema, input, "prepare_platform_core_pot_payment_v1", (value) => ({
    p_book_id: value.bookId,
    p_beneficiary_code: value.beneficiary,
    p_amount_minor: value.amountMinor,
    p_paid_on: value.paidOn,
    p_reference: value.reference,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  }));
}

export async function cancelAdminCorePotPayment(input: unknown) {
  return command(corePotCancellationSchema, input, "cancel_platform_core_pot_payment_v1", (value) => ({
    p_book_id: value.bookId,
    p_journal_id: value.journalId,
    p_reason: value.reason,
    p_correlation_id: randomUUID(),
  }));
}

export async function confirmAdminCorePotPayment(input: unknown) {
  return command(corePotConfirmationSchema, input, "record_platform_core_pot_payout", (value) => ({
    p_book_id: value.bookId,
    p_beneficiary_code: value.beneficiary,
    p_amount_minor: value.amountMinor,
    p_financial_journal_id: value.journalId,
    p_reference: value.reference,
    p_proof_hash: value.proofHash,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  }));
}

export async function ingestAdminPlatformCorePotSource(input: unknown): Promise<
  AdminCorePotResult<{ outcome: string; entryId: string; sourceType: string; sourceId: string; category: string; amountMinor: string }>
> {
  const parsed = ingestPlatformCorePotSourceSchema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "INVALID_INPUT" };
  const access = await writer();
  if (access.status === "error") return access;

  const value = parsed.data;
  const response = await access.value.rpc("ingest_platform_core_pot_sources_v1", {
    p_book_id: value.bookId,
    p_financial_journal_id: value.financialJournalId,
    // Keep exact decimal strings — Number() would round bigint > MAX_SAFE_INTEGER.
    p_credit_revenue_ledger_id: value.creditRevenueLedgerId ?? null,
    p_franchise_entry_fee_ledger_id: value.franchiseEntryFeeLedgerId ?? null,
    p_reason: value.reason,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: value.correlationId,
  });
  if (response.error) return { status: "error", reason: mapError(response.error) };

  const output = ingestPlatformCorePotSourceOutputSchema.safeParse(response.data);
  if (!output.success) return { status: "error", reason: "INVALID_RESPONSE" };
  return {
    status: "success",
    value: {
      outcome: output.data.outcome,
      entryId: output.data.post.entry_id,
      sourceType: output.data.source_type,
      sourceId: output.data.source_id,
      category: output.data.category,
      amountMinor: String(output.data.amount_minor),
    },
  };
}

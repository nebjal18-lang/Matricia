import { beforeEach, describe, expect, it, vi } from "vitest";
import { ingestAdminPlatformCorePotSource, loadAdminCorePotWorkspace, recordAdminCorePotExpense } from "./repository";

const mocks = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: mocks.access,
  hasPlatformRole: (roles: Set<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));

const bookId = "11111111-1111-4111-8111-111111111111";
const journalId = "22222222-2222-4222-8222-222222222222";
const entryId = "33333333-3333-4333-8333-333333333333";
const correlationId = "44444444-4444-4444-8444-444444444444";

const rpcSuccess = {
  outcome: "PLATFORM_CORE_POT_SOURCE_INGESTED",
  source_type: "CREDIT_REVENUE_LEDGER",
  source_id: "9001",
  amount_minor: "12000",
  category: "CORE_SUBSCRIPTION_REVENUE_ACQUIRED",
  post: { outcome: "PLATFORM_CORE_POT_ENTRY_POSTED", entry_id: entryId },
};

const authorized = (roles = ["FINANCE_MANAGER"], satisfied = true) => ({
  status: "ok" as const,
  client: { rpc: mocks.rpc },
  roles: new Set(roles),
  requirementSatisfied: satisfied,
  email: "finance@example.invalid",
  userId: bookId,
});

beforeEach(() => {
  mocks.access.mockReset().mockResolvedValue(authorized());
  mocks.rpc.mockReset().mockResolvedValue({ data: rpcSuccess, error: null });
});

describe("ingestAdminPlatformCorePotSource", () => {
  it("posts a validated credit revenue ledger row through the native ingest RPC", async () => {
    const result = await ingestAdminPlatformCorePotSource({
      bookId,
      financialJournalId: journalId,
      creditRevenueLedgerId: "9001",
      reason: "Acquisition Core validée",
      idempotencyKey: "INGEST-CORE-9001",
      correlationId,
    });
    expect(result).toMatchObject({
      status: "success",
      value: { outcome: "PLATFORM_CORE_POT_SOURCE_INGESTED", entryId, sourceType: "CREDIT_REVENUE_LEDGER", sourceId: "9001" },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("ingest_platform_core_pot_sources_v1", {
      p_book_id: bookId,
      p_financial_journal_id: journalId,
      p_credit_revenue_ledger_id: "9001",
      p_franchise_entry_fee_ledger_id: null,
      p_reason: "Acquisition Core validée",
      p_idempotency_key: "INGEST-CORE-9001",
      p_correlation_id: correlationId,
    });
  });

  it("preserves exact bigint ledger ids beyond Number.MAX_SAFE_INTEGER", async () => {
    const largeId = "9007199254740993";
    await ingestAdminPlatformCorePotSource({
      bookId,
      financialJournalId: journalId,
      creditRevenueLedgerId: largeId,
      reason: "Acquisition Core validée",
      idempotencyKey: "INGEST-CORE-LARGE",
      correlationId,
    });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "ingest_platform_core_pot_sources_v1",
      expect.objectContaining({ p_credit_revenue_ledger_id: largeId }),
    );
    // Guard: Number() would round this value — the RPC must receive the original string.
    expect(Number(largeId)).toBe(9007199254740992);
    expect(String(Number(largeId))).not.toBe(largeId);
  });

  it("requires exactly one source identifier", async () => {
    expect(
      await ingestAdminPlatformCorePotSource({
        bookId,
        financialJournalId: journalId,
        reason: "Sans source",
        idempotencyKey: "INGEST-MISSING",
        correlationId,
      }),
    ).toEqual({ status: "error", reason: "INVALID_INPUT" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("maps IT entry-fee exclusion conflicts from the database", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "23514", message: "IT_ENTRY_FEE_EXCLUDED_FROM_PLATFORM_POT" } });
    const result = await ingestAdminPlatformCorePotSource({
      bookId,
      financialJournalId: journalId,
      franchiseEntryFeeLedgerId: "42",
      reason: "Droit d'entrée encaissé",
      idempotencyKey: "INGEST-FEE-42",
      correlationId,
    });
    expect(result).toEqual({ status: "error", reason: "CONFLICT" });
  });
});

describe("caisse 50/50 commands and read model", () => {
  const expense = { bookId, category: "MARKETING_COST", amountMinor: "4000", spentOn: "2026-11-14", reason: "Facture 12", idempotencyKey: "expense-0001" };

  it("requires the finance role, then the second factor, before any command", async () => {
    mocks.access.mockResolvedValue(authorized(["MATRICIA_ADMIN"]));
    await expect(recordAdminCorePotExpense(expense)).resolves.toEqual({ status: "error", reason: "FORBIDDEN" });
    mocks.access.mockResolvedValue(authorized(["FINANCE_MANAGER"], false));
    await expect(recordAdminCorePotExpense(expense)).resolves.toEqual({ status: "error", reason: "MFA_REQUIRED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sends the amount as exact text", async () => {
    mocks.rpc.mockResolvedValue({ data: {}, error: null });
    await expect(recordAdminCorePotExpense(expense)).resolves.toMatchObject({ status: "success" });
    expect(mocks.rpc).toHaveBeenCalledWith("record_platform_core_pot_expense_v1", expect.objectContaining({ p_amount_minor: "4000", p_spent_on: "2026-11-14" }));
  });

  it.each([
    ["42501", "PLATFORM_CORE_INDEPENDENT_REVIEW_REQUIRED", "SECOND_PERSON_REQUIRED"],
    ["23514", "INSUFFICIENT_PLATFORM_CORE_POT_BALANCE", "INSUFFICIENT_BALANCE"],
    ["23514", "CORE_POT_CORRECTIVE_CLOSE_REQUIRED", "CLOSE_FIRST"],
    ["42501", "PLATFORM_CORE_POT_DENIED", "FORBIDDEN"],
    ["XX000", "anything else", "UNAVAILABLE"],
  ])("turns the refusal %s %s into %s", async (code, message, reason) => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code, message } });
    await expect(recordAdminCorePotExpense(expense)).resolves.toEqual({ status: "error", reason });
  });

  it("rejects a read model that does not match the contract", async () => {
    mocks.rpc.mockResolvedValue({ data: { asOf: "never" }, error: null });
    await expect(loadAdminCorePotWorkspace({ rpc: mocks.rpc }, null)).resolves.toEqual({ status: "error", reason: "INVALID_RESPONSE" });
    expect(mocks.rpc).toHaveBeenCalledWith("platform_core_pot_workspace_v1", { p_book_id: null });
  });
});

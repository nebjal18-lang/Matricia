import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: mocks.access,
  hasPlatformRole: (roles: ReadonlySet<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));

import { submitRefundAction, submitRefundReconciliationAction } from "./refund-actions";

const id = "11111111-1111-4111-8111-111111111111";
const idle = { status: "idle" } as const;
const allowed = { status: "ok", client: { rpc: mocks.rpc }, roles: new Set(["FINANCE_MANAGER"]), requirementSatisfied: true };
const form = (values: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.set(key, value); return data; };
const request = (change: Record<string, string> = {}) => form({ locale: "fr", action: "request", paymentId: "42", amount: "150.00", reason: "Double paiement constaté", key: id, ...change });
const reconciliation = (change: Record<string, string> = {}) => form({ locale: "ar", action: "request", refundRequestId: id, providerRefundId: "PP-12345678", reason: "Rapprochement du relevé", key: id, ...change });

describe("subscription refund actions", () => {
  beforeEach(() => {
    mocks.access.mockReset().mockResolvedValue(allowed);
    mocks.rpc.mockReset().mockResolvedValue({ data: id, error: null });
    mocks.revalidatePath.mockReset();
  });

  it.each([
    ["no session", { status: "error", reason: "UNAUTHENTICATED" }],
    ["no second factor", { ...allowed, requirementSatisfied: false }],
    ["a role outside finance", { ...allowed, roles: new Set(["MATRICIA_ADMIN"]) }],
  ])("writes nothing with %s", async (_label, access) => {
    mocks.access.mockResolvedValue(access);
    expect(await submitRefundAction(idle, request())).toEqual({ status: "error" });
    expect(await submitRefundReconciliationAction(idle, reconciliation())).toEqual({ status: "error" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sends the amount as exact cents, never a rounded number", async () => {
    expect(await submitRefundAction(idle, request())).toEqual({ status: "success" });
    expect(mocks.rpc).toHaveBeenCalledWith("request_subscription_refund_v1", { p_payment_event_id: "42", p_amount_minor: "15000", p_reason: "Double paiement constaté", p_idempotency_key: id });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/fr/administration/operations");
  });

  it.each([{ amount: "150" }, { amount: "-1.00" }, { amount: "1,5" }, { paymentId: "0" }, { reason: "court" }, { key: "x" }, { action: "delete" }, { locale: "en" }] as Record<string, string>[])("refuses %o without writing", async (change) => {
    expect(await submitRefundAction(idle, request(change))).toEqual({ status: "error" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("passes the second administrator's decision and reports only a recognised outcome", async () => {
    mocks.rpc.mockResolvedValue({ data: { outcome: "REFUND_AUTHORIZED" }, error: null });
    expect(await submitRefundAction(idle, form({ locale: "fr", action: "approve", requestId: id }))).toEqual({ status: "success" });
    expect(mocks.rpc).toHaveBeenCalledWith("decide_subscription_refund_v1", { p_request_id: id, p_approve: true });
    mocks.rpc.mockResolvedValue({ data: { outcome: "SOMETHING_ELSE" }, error: null });
    expect(await submitRefundAction(idle, form({ locale: "fr", action: "cancel", requestId: id }))).toEqual({ status: "error" });
  });

  it("never reports success when the database refuses", async () => {
    mocks.rpc.mockResolvedValue({ data: id, error: { code: "42501" } });
    expect(await submitRefundAction(idle, request())).toEqual({ status: "error" });
    expect(await submitRefundReconciliationAction(idle, reconciliation())).toEqual({ status: "error" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("requests and decides a reconciliation", async () => {
    expect(await submitRefundReconciliationAction(idle, reconciliation())).toEqual({ status: "success" });
    expect(mocks.rpc).toHaveBeenCalledWith("request_refund_reconciliation_v1", { p_refund_request_id: id, p_provider_refund_id: "PP-12345678", p_reason: "Rapprochement du relevé", p_idempotency_key: id });
    mocks.rpc.mockResolvedValue({ data: { outcome: "REFUND_RECONCILIATION_DECIDED" }, error: null });
    expect(await submitRefundReconciliationAction(idle, form({ locale: "ar", action: "cancel", reconciliationId: id }))).toEqual({ status: "success" });
    expect(mocks.rpc).toHaveBeenLastCalledWith("decide_refund_reconciliation_v1", { p_request_id: id, p_approve: false });
    expect(mocks.revalidatePath).toHaveBeenLastCalledWith("/ar/administration/operations");
  });
});

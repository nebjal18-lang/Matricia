vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => {
  const rpc = vi.fn(), access = vi.fn();
  return { rpc, access, client: { rpc: (...args: unknown[]) => rpc(...args) } };
});
vi.mock("@/modules/shared/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({ rpc: vi.fn() }) }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => mocks.client }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: () => mocks.access(),
  hasPlatformRole: (roles: Set<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));
vi.mock("@/modules/admin/data/providers/model", async () => await import("@/modules/admin/data/providers/model"));
vi.mock("@/modules/provider/data/billing/model", async () => await import("@/modules/provider/data/billing/model"));
import { setProviderReviewSla, type AdminProviderActionState } from "./actions";

const idle: AdminProviderActionState = { status: "idle" };
function form(patch: Record<string, string> = {}) {
  const data = new FormData();
  const values = { businessDays: "2", warningPercent: "75", holidays: "2026-12-25\n2026-12-22, 2026-12-25", reason: "Fêtes de fin d'année", ...patch };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const grant = (roles: string[], requirementSatisfied = true) => mocks.access.mockResolvedValue({ status: "ok", client: mocks.client, userId: "u", email: null, roles: new Set(roles), requirementSatisfied });

beforeEach(() => {
  mocks.rpc.mockReset().mockImplementation(async (name: string) => name === "get_provider_review_sla_v1"
    ? { data: { version: 3, business_days: 2, warning_percent: 75, holidays: [] }, error: null }
    : { data: { outcome: "PROVIDER_REVIEW_SLA_CHANGED", version: 4 }, error: null });
  grant(["MATRICIA_ADMIN"]);
});

describe("setProviderReviewSla (plan 4.6)", () => {
  it("envoie une version avec des jours fériés triés et dédoublonnés, sous une clé d'idempotence stable", async () => {
    const first = await setProviderReviewSla(idle, form());
    expect(first).toEqual({ status: "success", outcome: "PROVIDER_REVIEW_SLA_CHANGED" });
    const call = mocks.rpc.mock.calls.find(([name]) => name === "set_provider_review_sla_v1");
    expect(call?.[1]).toMatchObject({ p_business_days: 2, p_warning_percent: 75, p_holidays: ["2026-12-22", "2026-12-25"], p_reason: "Fêtes de fin d'année" });
    const key = String(call?.[1].p_idempotency_key);
    expect(key).toMatch(/^sla-[a-f0-9]{40}$/u);
    mocks.rpc.mockClear();
    await setProviderReviewSla(idle, form());
    const again = mocks.rpc.mock.calls.find(([name]) => name === "set_provider_review_sla_v1");
    expect(again?.[1].p_idempotency_key).toBe(key);
    mocks.rpc.mockClear();
    await setProviderReviewSla(idle, form({ businessDays: "3" }));
    expect(mocks.rpc.mock.calls.find(([name]) => name === "set_provider_review_sla_v1")?.[1].p_idempotency_key).not.toBe(key);
  });

  it("refuse sans appeler la base des valeurs hors bornes, une date impossible ou un motif trop court", async () => {
    for (const patch of ([{ businessDays: "0" }, { businessDays: "31" }, { warningPercent: "49" }, { warningPercent: "96" }, { holidays: "25/12/2026" }, { holidays: "2026-13-40" }, { reason: "ab" }] as Array<Record<string, string>>)) {
      expect(await setProviderReviewSla(idle, form(patch))).toEqual({ status: "error", reason: "VALIDATION" });
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("réserve le changement à SUPER_ADMIN et MATRICIA_ADMIN, avec double authentification", async () => {
    grant(["COMPLIANCE_MANAGER"]);
    expect(await setProviderReviewSla(idle, form())).toEqual({ status: "error", reason: "FORBIDDEN" });
    grant(["MATRICIA_ADMIN"], false);
    expect(await setProviderReviewSla(idle, form())).toEqual({ status: "error", reason: "MFA_REQUIRED" });
    mocks.access.mockResolvedValue({ status: "error", reason: "UNAUTHENTICATED" });
    expect(await setProviderReviewSla(idle, form())).toEqual({ status: "error", reason: "UNAUTHENTICATED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("remonte un refus de la base sans afficher de succès", async () => {
    mocks.rpc.mockImplementation(async (name: string) => name === "get_provider_review_sla_v1"
      ? { data: { version: 3 }, error: null }
      : { data: null, error: { code: "42501", message: "PROVIDER_REVIEW_SLA_WRITE_DENIED" } });
    const result = await setProviderReviewSla(idle, form());
    expect(result.status).toBe("error");
  });
});

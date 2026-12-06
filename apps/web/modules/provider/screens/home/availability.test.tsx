import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), previous: vi.fn(), user: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: mocks.user },
    rpc: mocks.rpc,
    from: () => {
      const chain = { select: () => chain, eq: () => chain, is: () => chain, order: () => chain, limit: () => chain, maybeSingle: mocks.previous };
      return chain;
    },
  }),
}));

import { setProviderAvailability } from "./availability-action";
import { AvailabilitySwitch } from "./availability-switch";

const org = "11111111-1111-4111-8111-111111111111";
const key = "22222222-2222-4222-8222-222222222222";
const idle = { status: "idle" } as const;
function form(status: string, locale = "fr") {
  const data = new FormData();
  data.set("organizationId", org); data.set("locale", locale); data.set("capacityStatus", status); data.set("idempotencyKey", key);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ data: { user: { id: "u" } } });
  mocks.previous.mockResolvedValue({ data: { available_units: 3, lead_time_days: 5 }, error: null });
  mocks.rpc.mockResolvedValue({ data: { outcome: "PROVIDER_CAPACITY_DECLARED", capacity_status: "FULL", command_id: key }, error: null });
});

describe("setProviderAvailability", () => {
  it("declares FULL through the governed capacity command with the previous lead time", async () => {
    await expect(setProviderAvailability(idle, form("FULL"))).resolves.toEqual({ status: "success", capacityStatus: "FULL" });
    expect(mocks.rpc).toHaveBeenCalledWith("declare_provider_capacity", expect.objectContaining({
      p_provider_organization_id: org, p_service_id: null, p_capacity_status: "FULL", p_available_units: 0, p_lead_time_days: 5, p_idempotency_key: key,
    }));
  });

  it("asks for the full form instead of inventing a volume", async () => {
    mocks.previous.mockResolvedValue({ data: null, error: null });
    await expect(setProviderAvailability(idle, form("AVAILABLE"))).resolves.toEqual({ status: "error", reason: "DETAILS_REQUIRED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("maps a denied role and rejects invalid input without a server call", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "PROVIDER_SCOPE_DENIED" } });
    await expect(setProviderAvailability(idle, form("PAUSED"))).resolves.toEqual({ status: "error", reason: "FORBIDDEN" });
    vi.clearAllMocks();
    await expect(setProviderAvailability(idle, form("OPEN"))).resolves.toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refuses an unauthenticated call", async () => {
    mocks.user.mockResolvedValue({ data: { user: null } });
    await expect(setProviderAvailability(idle, form("FULL"))).resolves.toEqual({ status: "error", reason: "UNAUTHENTICATED" });
  });
});

describe("AvailabilitySwitch", () => {
  it("shows four labelled choices with the current one pressed, in French and Arabic", () => {
    const fr = renderToStaticMarkup(<AvailabilitySwitch locale="fr" organizationId={org} current="LIMITED" detailsHref="/fr/x" idempotencyKey={key} />);
    for (const label of ["Disponible", "Limité", "Complet", "En pause"]) expect(fr).toContain(label);
    expect(fr).toMatch(/aria-pressed="true"[^>]*value="LIMITED"|value="LIMITED"[^>]*aria-pressed="true"/);
    expect(fr.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(fr).toContain("Vous recevez moins de demandes.");
    const ar = renderToStaticMarkup(<AvailabilitySwitch locale="ar" organizationId={org} current="AVAILABLE" detailsHref="/ar/x" idempotencyKey={key} />);
    expect(ar).toContain("متاح");
    expect(ar).toContain("تتلقون الطلبات الجديدة.");
  });
});

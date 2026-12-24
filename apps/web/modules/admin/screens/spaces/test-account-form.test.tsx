import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { setOrganizationTestAccount } from "./test-account-action";
import { TestAccountForm } from "./test-account-form";

const organizationId = "11111111-1111-4111-8111-111111111111";
const idempotencyKey = "22222222-2222-4222-8222-222222222222";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries({ locale: "fr", organizationId, idempotencyKey, reason: "compte de recette", ...fields })) data.set(name, value);
  return data;
}

function client(rpc: ReturnType<typeof vi.fn>, user: { id: string } | null = { id: "admin" }) {
  return { auth: { getUser: async () => ({ data: { user } }) }, rpc } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>;
}

describe("compte de test", () => {
  afterEach(() => vi.mocked(getSupabaseServerClient).mockReset());

  it("shows the current state of the box in French and Arabic", () => {
    for (const [locale, label] of [["fr", "Ceci est un compte de test"], ["ar", "هذا حساب اختبار"]] as const) {
      const ticked = renderToStaticMarkup(<TestAccountForm locale={locale} organizationId={organizationId} isTestAccount idempotencyKey={idempotencyKey} />);
      expect(ticked).toContain(label);
      expect(ticked).toContain("checked");
      expect(renderToStaticMarkup(<TestAccountForm locale={locale} organizationId={organizationId} isTestAccount={false} idempotencyKey={idempotencyKey} />)).not.toContain('checked=""');
    }
  });

  it("sends the box and the reason to the audited database command", async () => {
    const rpc = vi.fn(async () => ({ data: true, error: null }));
    vi.mocked(getSupabaseServerClient).mockResolvedValue(client(rpc));
    await expect(setOrganizationTestAccount({ status: "idle" }, form({ isTest: "on" }))).resolves.toEqual({ status: "success", isTestAccount: true });
    expect(rpc).toHaveBeenCalledWith("set_organization_test_account_v1", { p_organization_id: organizationId, p_is_test: true, p_reason: "compte de recette", p_idempotency_key: idempotencyKey });
  });

  it("refuses a missing reason, an anonymous caller and a role the database rejects", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: "42501" } }));
    vi.mocked(getSupabaseServerClient).mockResolvedValue(client(rpc));
    await expect(setOrganizationTestAccount({ status: "idle" }, form({ reason: " " }))).resolves.toEqual({ status: "error", reason: "VALIDATION" });
    await expect(setOrganizationTestAccount({ status: "idle" }, form({}))).resolves.toEqual({ status: "error", reason: "FORBIDDEN" });
    vi.mocked(getSupabaseServerClient).mockResolvedValue(client(rpc, null));
    await expect(setOrganizationTestAccount({ status: "idle" }, form({}))).resolves.toEqual({ status: "error", reason: "UNAUTHENTICATED" });
  });
});

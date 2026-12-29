"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type TestAccountState =
  | { status: "idle" }
  | { status: "success"; isTestAccount: boolean }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "FAILED" };

const schema = z.object({
  locale: z.enum(["fr", "ar"]),
  organizationId: z.string().uuid(),
  isTest: z.boolean(),
  reason: z.string().trim().min(3).max(500),
  idempotencyKey: z.string().uuid(),
});

/** Ticks or unticks « compte de test ». The database checks the role and writes the audit entry. */
export async function setOrganizationTestAccount(_previous: TestAccountState, form: FormData): Promise<TestAccountState> {
  const parsed = schema.safeParse({
    locale: form.get("locale"),
    organizationId: form.get("organizationId"),
    isTest: form.get("isTest") === "on",
    reason: form.get("reason"),
    idempotencyKey: form.get("idempotencyKey"),
  });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const result = await client.rpc("set_organization_test_account_v1", {
    p_organization_id: parsed.data.organizationId,
    p_is_test: parsed.data.isTest,
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (result.error) return { status: "error", reason: result.error.code === "42501" ? "FORBIDDEN" : "FAILED" };
  revalidatePath(`/${parsed.data.locale}/administration`, "layout");
  return { status: "success", isTestAccount: parsed.data.isTest };
}

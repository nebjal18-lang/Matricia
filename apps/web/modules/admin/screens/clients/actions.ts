"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { documentReviewInput } from "@/modules/admin/data/clients/model";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type DocumentReviewState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "MFA_REQUIRED" | "FORBIDDEN" | "CONFLICT" | "FAILED" };

const reviewers = ["SUPER_ADMIN", "MATRICIA_ADMIN", "COMPLIANCE_MANAGER"];
const requirementSchema = z.array(z.object({ requirement_satisfied: z.boolean(), matched_role_codes: z.array(z.string()) }).passthrough()).length(1);
const outcomeSchema = z.object({ outcome: z.string().min(3) }).passthrough();
const text = (data: FormData, key: string) => String(data.get(key) ?? "");

function failure(error: { code?: string; message?: string }): DocumentReviewState {
  if (error.message?.includes("AAL2_REQUIRED")) return { status: "error", reason: "MFA_REQUIRED" };
  if (error.code === "42501") return { status: "error", reason: "FORBIDDEN" };
  const conflict = ["40001", "PT409", "55000", "23505"].includes(error.code ?? "") || /IDEMPOTENCY|HASH_MISMATCH/u.test(error.message ?? "");
  return { status: "error", reason: conflict ? "CONFLICT" : "FAILED" };
}

/** Records the opinion of a central reviewer on one client document. The database checks the role, the scan and the exact file again. */
export async function reviewComplianceDocument(_: DocumentReviewState, data: FormData): Promise<DocumentReviewState> {
  const locale = text(data, "locale");
  const parsed = documentReviewInput.safeParse({
    documentId: text(data, "documentId"),
    decision: text(data, "decision"),
    verifiedSha256: text(data, "verifiedSha256"),
    publicReason: text(data, "publicReason"),
    internalReason: text(data, "internalReason"),
    idempotencyKey: text(data, "idempotencyKey"),
  });
  if (!parsed.success || !isLocale(locale)) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const assurance = await client.rpc("get_my_account_security_requirement");
  if (assurance.error) return failure(assurance.error);
  const requirement = requirementSchema.safeParse(assurance.data);
  if (!requirement.success) return { status: "error", reason: "FAILED" };
  if (!requirement.data[0]!.matched_role_codes.some((role) => reviewers.includes(role))) return { status: "error", reason: "FORBIDDEN" };
  if (!requirement.data[0]!.requirement_satisfied) return { status: "error", reason: "MFA_REQUIRED" };
  const value = parsed.data;
  const result = await client.rpc("review_client_compliance_document", {
    p_document_id: value.documentId,
    p_decision: value.decision,
    p_verified_sha256: value.decision === "VERIFIED" ? value.verifiedSha256 : null,
    p_reason_public: value.publicReason || null,
    p_reason_internal: value.internalReason || null,
    p_idempotency_key: value.idempotencyKey,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(result.error);
  if (!outcomeSchema.safeParse(result.data).success) return { status: "error", reason: "FAILED" };
  revalidatePath(`/${locale}/administration/conformite-clients`, "layout");
  return { status: "success" };
}

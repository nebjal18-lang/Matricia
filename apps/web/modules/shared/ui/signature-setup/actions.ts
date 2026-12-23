"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getOrArchiveSignatureDocument } from "@/modules/shared/lib/signature-documents/archive";
import { signatureSetupSchema, type SignatureSetupState } from "@/modules/shared/lib/signature-setup/model";
import { getSupabaseAdminClient } from "@/modules/shared/lib/supabase/admin";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const BUCKET = "signature-provider-evidence";
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
type Failure = Extract<SignatureSetupState, { status: "error" }>;
const failure = (reason: Failure["reason"]): SignatureSetupState => ({ status: "error", reason });

function fromDatabase(error: { code?: string; message?: string }): SignatureSetupState {
  const message = error.message ?? "";
  if (error.code === "42501") return failure("FORBIDDEN");
  if (/SIGNATURE_PROVIDER_NOT_CONFIGURED|ENVIRONMENT_UNCONFIGURED|LEVEL_NOT_SUPPORTED/u.test(message)) return failure("NOT_CONFIGURED");
  if (/ALREADY|IDEMPOTENCY|STALE|INVALID_SIGNATURE/u.test(message)) return failure("CONFLICT");
  return failure("FAILED");
}

/** Authenticated session and the server view of the setup; nothing below trusts the form for authority. */
async function open(form: FormData) {
  const locale = String(form.get("locale") ?? ""), contractId = uuid.safeParse(form.get("contractId"));
  if (!isLocale(locale) || !contractId.success) return { ok: false, state: failure("VALIDATION") } as const;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { ok: false, state: failure("UNAUTHENTICATED") } as const;
  const read = await client.rpc("get_contract_signature_setup_v1", { p_contract_id: contractId.data });
  if (read.error) return { ok: false, state: fromDatabase(read.error) } as const;
  const setup = signatureSetupSchema.safeParse(read.data);
  if (!setup.success) return { ok: false, state: failure("FAILED") } as const;
  const refresh = () => {
    revalidatePath(`/${locale}/signatures/contrat/${contractId.data}`);
    revalidatePath(`/${locale}/client/contrats`);
  };
  return { ok: true, locale, client, userId: auth.user.id, setup: setup.data, refresh } as const;
}

export async function startContractSignature(_: SignatureSetupState, form: FormData): Promise<SignatureSetupState> {
  const context = await open(form);
  if (!context.ok) return context.state;
  const { client, setup, locale, userId } = context;
  if (setup.side !== "CLIENT") return failure("FORBIDDEN");
  if (!setup.policy) return failure("NOT_CONFIGURED");
  if (setup.contractStatus !== "DRAFT" || setup.envelope) return failure("CONFLICT");
  const document = await getOrArchiveSignatureDocument(client, () => getSupabaseAdminClient(), { kind: "CONTRACT", contractId: setup.contractId }, locale, userId);
  if (!document.ok) return failure("DOCUMENT");
  const created = await client.rpc("create_signature_envelope", {
    p_contract_id: setup.contractId,
    p_contract_version_id: setup.contractVersionId,
    p_provider_code: setup.policy.providerCode,
    p_environment: setup.policy.environment,
    p_requested_level: setup.policy.level,
    p_document_file_name: `contrat-v${setup.versionNumber}-${locale}.pdf`,
    p_document_storage_path: document.artifact.storage_path,
    p_document_sha256: document.artifact.pdf_sha256,
    p_idempotency_key: randomUUID(),
    p_correlation_id: randomUUID(),
  });
  if (created.error) return fromDatabase(created.error);
  context.refresh();
  return { status: "success" };
}

export async function addContractSigner(_: SignatureSetupState, form: FormData): Promise<SignatureSetupState> {
  const context = await open(form);
  if (!context.ok) return context.state;
  const { client, setup } = context;
  const input = z.object({ side: z.enum(["CLIENT", "PROVIDER"]), signerUserId: uuid }).safeParse({ side: form.get("side"), signerUserId: form.get("signerUserId") });
  if (!input.success) return failure("VALIDATION");
  if (setup.side !== "CLIENT") return failure("FORBIDDEN");
  if (!setup.envelope) return failure("CONFLICT");
  const added = await client.rpc("add_contract_signature_signer_v1", {
    p_envelope_id: setup.envelope.id,
    p_side: input.data.side,
    p_signer_user_id: input.data.signerUserId,
    p_idempotency_key: `signer:${setup.envelope.id}:${input.data.side}:${input.data.signerUserId}`,
  });
  if (added.error) return fromDatabase(added.error);
  context.refresh();
  return { status: "success" };
}

export async function recordSignerAuthority(_: SignatureSetupState, form: FormData): Promise<SignatureSetupState> {
  const context = await open(form);
  if (!context.ok) return context.state;
  const { client, setup } = context;
  const input = z.object({ signerId: uuid, authorityType: z.enum(["LEGAL_REPRESENTATIVE", "MANDATE", "DELEGATION"]), validFrom: day, validUntil: day })
    .safeParse({ signerId: form.get("signerId"), authorityType: form.get("authorityType"), validFrom: form.get("validFrom"), validUntil: form.get("validUntil") });
  if (!input.success || input.data.validUntil < input.data.validFrom) return failure("VALIDATION");
  // Each party records the authority of its own signer only.
  const signer = setup.signers.find((item) => item.id === input.data.signerId && item.side === setup.side);
  if (!signer) return failure("FORBIDDEN");
  const file = form.get("evidence");
  if (!(file instanceof File) || file.size < 5 || file.size > MAX_EVIDENCE_BYTES) return failure("FILE");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") return failure("FILE");
  const sha = createHash("sha256").update(bytes).digest("hex");
  const path = `authority/${signer.id}/${sha}.pdf`;
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.data?.currentLevel !== "aal2") return failure("MFA_REQUIRED");
  const admin = getSupabaseAdminClient();
  const stored = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf", cacheControl: "0", upsert: false });
  const existed = stored.error && String((stored.error as { statusCode?: unknown }).statusCode ?? "") === "409";
  if (stored.error && !existed) return failure("FAILED");
  const recorded = await client.rpc("authorize_signature_signer", {
    p_signer_id: signer.id,
    p_authority_type: input.data.authorityType,
    p_authority_scope: ["CONTRACT_SIGNATURE"],
    // The mandate covers exactly the contract being signed.
    p_amount_ceiling_minor: setup.priceMinor,
    p_currency: setup.currency,
    p_valid_from: input.data.validFrom,
    p_valid_until: input.data.validUntil,
    p_evidence_storage_path: path,
    p_evidence_sha256: sha,
    p_idempotency_key: `authority:${signer.id}:${sha}:${input.data.validFrom}:${input.data.validUntil}`,
    p_correlation_id: randomUUID(),
  });
  if (recorded.error) {
    if (!existed) await admin.storage.from(BUCKET).remove([path]);
    return fromDatabase(recorded.error);
  }
  context.refresh();
  return { status: "success" };
}

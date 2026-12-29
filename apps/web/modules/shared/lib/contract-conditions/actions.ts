"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { availableEvents, buildBundle, DECISIONS, draftSchema, evidenceSource, latestDeliveryHash, OBLIGATION_EVENT_TYPES, obligationStatus, sha256Hex, SIDES } from "./model";
import { loadContractConditions } from "./repository";
import type { ConditionsActionState, ConditionsFailure } from "./state";

const id = z.string().uuid();
const reason = z.string().trim().min(3).max(1000);
const target = z.object({ side: z.enum(SIDES), organizationId: id, contractId: id, idempotencyKey: id });
const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const failed = (failure: ConditionsFailure): ConditionsActionState => ({ status: "error", reason: failure });
const targetOf = (form: FormData) => target.safeParse({ side: text(form, "side"), organizationId: text(form, "organizationId"), contractId: text(form, "contractId"), idempotencyKey: text(form, "idempotencyKey") });

/** Les codes d'erreur de la base deviennent des raisons lisibles ; jamais le message technique. */
function failureOf(error: { code?: string; message?: string }): ConditionsFailure {
  const message = error.message ?? "";
  if (message.includes("CONTRACT_LIFECYCLE_PROPOSAL_PENDING")) return "PENDING_EXISTS";
  if (message.includes("CONTRACT_LIFECYCLE_ALREADY_AGREED")) return "ALREADY_AGREED";
  if (message.includes("CONTRACT_LIFECYCLE_ALREADY_DECIDED")) return "ALREADY_DECIDED";
  if (message.includes("CONTRACT_LIFECYCLE_PROPOSAL_CHANGED")) return "PROPOSAL_CHANGED";
  if (message.includes("CONTRACT_LIFECYCLE_VERSION_OUTDATED")) return "VERSION_OUTDATED";
  if (error.code === "42501") return "FORBIDDEN";
  if (error.code === "22023") return "VALIDATION";
  if (["40001", "PT409", "55000", "23505"].includes(error.code ?? "") || message.includes("IDEMPOTENCY")) return "CONFLICT";
  return "FAILED";
}

async function run(name: string, args: Record<string, unknown>): Promise<ConditionsActionState> {
  const client = await getSupabaseServerClient();
  const auth = await client.auth.getUser();
  if (!auth.data.user) return failed("UNAUTHENTICATED");
  const result = await client.rpc(name, args);
  if (result.error) return failed(failureOf(result.error));
  const outcome = z.object({ outcome: z.string().min(3) }).passthrough().safeParse(result.data);
  if (!outcome.success) return failed("FAILED");
  for (const space of ["client", "sous-traitant"]) revalidatePath(`/[locale]/${space}/contrats/[contractId]/conditions`, "page");
  return { status: "success", outcome: outcome.data.outcome };
}

export async function proposeConditions(_: ConditionsActionState, form: FormData): Promise<ConditionsActionState> {
  const scope = targetOf(form);
  let raw: unknown;
  try { raw = JSON.parse(text(form, "draft")); } catch { return failed("VALIDATION"); }
  const draft = draftSchema.safeParse(raw);
  if (!scope.success || !draft.success) return failed("VALIDATION");
  // Les parties et la version viennent de la base, jamais du navigateur.
  const current = await loadContractConditions(scope.data.side, scope.data.organizationId, scope.data.contractId);
  if (current.status === "error") return failed(current.reason === "UNAUTHENTICATED" || current.reason === "FORBIDDEN" ? current.reason : "FAILED");
  if (text(form, "versionId") !== current.value.version.id) return failed("VERSION_OUTDATED");
  const bundle = buildBundle(
    draft.data,
    { clientOrganizationId: current.value.clientOrganizationId, providerOrganizationId: current.value.providerOrganizationId, contractVersion: current.value.version.number },
    (value) => createHash("sha256").update(value).digest("hex"),
  );
  return run("record_contract_lifecycle_bundle_v41", {
    p_contract_version_id: current.value.version.id,
    p_terms: bundle.terms,
    p_annexes: bundle.annexes,
    p_obligations: bundle.obligations,
    p_idempotency_key: scope.data.idempotencyKey,
  });
}

export async function decideConditions(_: ConditionsActionState, form: FormData): Promise<ConditionsActionState> {
  const parsed = z
    .object({ proposalId: id, contentHash: sha256Hex, decision: z.enum(DECISIONS), reason, idempotencyKey: id })
    .safeParse({ proposalId: text(form, "proposalId"), contentHash: text(form, "contentHash"), decision: text(form, "decision"), reason: text(form, "reason"), idempotencyKey: text(form, "idempotencyKey") });
  if (!parsed.success) return failed("VALIDATION");
  // Une acceptation engage l'organisation : elle exige la case de lecture cochée.
  if (parsed.data.decision === "ACCEPT" && text(form, "confirmed") !== "yes") return failed("CONFIRMATION_REQUIRED");
  return run("decide_contract_lifecycle_bundle_v41", {
    p_proposal_id: parsed.data.proposalId,
    p_expected_content_hash: parsed.data.contentHash,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
}

export async function recordObligationStep(_: ConditionsActionState, form: FormData): Promise<ConditionsActionState> {
  const scope = targetOf(form);
  const parsed = z
    .object({ obligationId: id, eventType: z.enum(OBLIGATION_EVENT_TYPES), reason, evidenceHash: z.union([z.literal(""), sha256Hex]) })
    .safeParse({ obligationId: text(form, "obligationId"), eventType: text(form, "eventType"), reason: text(form, "reason"), evidenceHash: text(form, "evidenceHash") });
  if (!scope.success || !parsed.success) return failed("VALIDATION");
  const { eventType, evidenceHash } = parsed.data;
  if (evidenceSource(eventType) !== "NONE" && !evidenceHash) return failed("EVIDENCE_REQUIRED");

  const current = await loadContractConditions(scope.data.side, scope.data.organizationId, scope.data.contractId);
  if (current.status === "error") return failed(current.reason === "UNAUTHENTICATED" || current.reason === "FORBIDDEN" ? current.reason : "FAILED");
  const obligation = current.value.obligations.find((item) => item.id === parsed.data.obligationId);
  if (!obligation) return failed("FORBIDDEN");
  const owes = current.value.viewer.canTrack && obligation.obligor === scope.data.side;
  const receives = current.value.viewer.canTrack && obligation.obligor !== scope.data.side;
  const allowed = availableEvents(obligationStatus(obligation.events), { owes, receives, canDecide: current.value.viewer.canCommit });
  if (!allowed.includes(eventType)) return failed("CONFLICT");
  // La réception porte sur la preuve réellement examinée.
  if (evidenceSource(eventType) === "LATEST" && evidenceHash !== latestDeliveryHash(obligation.events)) return failed("CONFLICT");
  return run("record_contract_obligation_delivery_v41", {
    p_obligation_id: obligation.id,
    p_event_type: eventType,
    p_evidence_hash: evidenceSource(eventType) === "NONE" ? null : evidenceHash,
    p_reason: parsed.data.reason,
    p_idempotency_key: scope.data.idempotencyKey,
  });
}

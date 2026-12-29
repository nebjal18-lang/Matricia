"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { decimalToMinor, directPaymentCopy, errorCode, paymentMethods, type DirectPaymentState } from "./direct-payment";
import { casablancaLocalToIso } from "@/modules/shared/lib/geo/casablanca-time";

const uuid = z.string().uuid();
const locale = z.enum(["fr", "ar"]);
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const failure = (code: string): DirectPaymentState => ({ status: "error", code });
const known = directPaymentCopy("fr").results;

/** Le client déclare avoir payé le sous-traitant. Montants et fournisseur viennent de la base, jamais du formulaire. */
export async function declareDirectPaymentAction(_: DirectPaymentState, form: FormData): Promise<DirectPaymentState> {
  const parsed = z.object({
    locale, missionId: uuid, idempotencyKey: uuid,
    paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    method: z.enum(paymentMethods),
    reference: z.string().min(3).max(200),
  }).safeParse({ locale: text(form, "locale"), missionId: text(form, "missionId"), idempotencyKey: text(form, "idempotencyKey"), paidAt: text(form, "paidAt"), method: text(form, "method"), reference: text(form, "reference") });
  const minor = decimalToMinor(text(form, "amount"));
  if (!parsed.success || !minor) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return failure("ERROR");
  const mission = await client.from("missions").select("id,client_organization_id,provider_organization_id,contract_version_id").eq("id", parsed.data.missionId).maybeSingle();
  if (mission.error || !mission.data) return failure("ERROR");
  const version = await client.from("contract_versions").select("price_minor,currency").eq("id", mission.data.contract_version_id).maybeSingle();
  if (version.error || !version.data) return failure("ERROR");
  const result = await client.rpc("record_direct_client_provider_payment", {
    p_client_organization_id: mission.data.client_organization_id,
    p_provider_organization_id: mission.data.provider_organization_id,
    p_mission_id: mission.data.id,
    p_contract_version_id: mission.data.contract_version_id,
    p_contractual_amount_minor: String(version.data.price_minor),
    p_declared_paid_minor: minor,
    p_currency: version.data.currency,
    p_paid_at: casablancaLocalToIso(`${parsed.data.paidAt}T12:00`),
    p_payment_method: parsed.data.method,
    p_provider_reference: parsed.data.reference,
    p_proof_hash: null,
    p_confirmation_status: "DECLARED",
    p_idempotency_key: parsed.data.idempotencyKey,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(errorCode(result.error.message, known));
  revalidatePath(`/${parsed.data.locale}/client/missions/${parsed.data.missionId}`);
  return { status: "success", code: "DIRECT_PAYMENT_RECORDED" };
}

/** Le sous-traitant confirme ou conteste la réception ; jamais le déclarant (contrôlé en base). */
export async function decideDirectPaymentAction(_: DirectPaymentState, form: FormData): Promise<DirectPaymentState> {
  const parsed = z.object({
    locale, paymentId: uuid, idempotencyKey: uuid,
    decision: z.enum(["confirm", "dispute"]),
    reason: z.string().min(1).max(2000),
  }).safeParse({ locale: text(form, "locale"), paymentId: text(form, "paymentId"), idempotencyKey: text(form, "idempotencyKey"), decision: text(form, "decision"), reason: text(form, "reason") });
  if (!parsed.success) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const result = await client.rpc("confirm_direct_client_provider_payment_v1", {
    p_payment_id: parsed.data.paymentId,
    p_confirmed: parsed.data.decision === "confirm",
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(errorCode(result.error.message, known));
  revalidatePath(`/${parsed.data.locale}/sous-traitant/facturation`);
  return { status: "success", code: parsed.data.decision === "confirm" ? "DIRECT_PAYMENT_CONFIRMED" : "DIRECT_PAYMENT_DISPUTED" };
}

/** Frais : une ligne par frais, « CATÉGORIE;montant;référence ». */
function parseFees(value: string): Array<{ category: string; amount_minor: string; reference: string }> | null {
  const fees: Array<{ category: string; amount_minor: string; reference: string }> = [];
  for (const line of value.split(/\r?\n/u).map((item) => item.trim()).filter(Boolean)) {
    const [category, amount, ...reference] = line.split(";").map((part) => part.trim());
    const minor = decimalToMinor(amount ?? "");
    if (!category || !minor || !reference.join(";")) return null;
    fees.push({ category: category.toUpperCase(), amount_minor: minor, reference: reference.join(";") });
  }
  return fees;
}

/** La finance répartit la commission V2 d'un paiement confirmé ; la règle est celle active à la date du paiement. */
export async function allocateCommissionAction(_: DirectPaymentState, form: FormData): Promise<DirectPaymentState> {
  const parsed = z.object({ locale, paymentId: uuid, idempotencyKey: z.string().min(8).max(200), franchiseId: uuid.nullable() })
    .safeParse({ locale: text(form, "locale"), paymentId: text(form, "paymentId"), idempotencyKey: text(form, "idempotencyKey"), franchiseId: text(form, "franchiseId") || null });
  const price = decimalToMinor(text(form, "price"));
  const fees = parseFees(text(form, "fees"));
  if (!parsed.success || !price || !fees) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const result = await client.rpc("allocate_mission_commission_v2", {
    p_payment_evidence_id: parsed.data.paymentId,
    p_franchise_id: parsed.data.franchiseId,
    p_price_ex_tax_minor: price,
    p_fees: fees,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(errorCode(result.error.message, known));
  // Pas de revalidation : la ligne reste affichée avec son accusé ; la file se met à jour au prochain chargement.
  return { status: "success", code: "MISSION_COMMISSION_ALLOCATED" };
}

/** La finance trace la commission HT réellement reçue ; les droits et le reste dû sont contrôlés en base. */
export async function recordCommissionReceiptAction(_: DirectPaymentState, form: FormData): Promise<DirectPaymentState> {
  const parsed = z.object({
    locale, allocationId: uuid, idempotencyKey: z.string().min(8).max(200),
    receivedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    method: z.enum(paymentMethods),
    reference: z.string().min(3).max(200),
  }).safeParse({ locale: text(form, "locale"), allocationId: text(form, "allocationId"), idempotencyKey: text(form, "idempotencyKey"), receivedOn: text(form, "receivedOn"), method: text(form, "method"), reference: text(form, "reference") });
  const minor = decimalToMinor(text(form, "amount"));
  if (!parsed.success || !minor) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const result = await client.rpc("record_mission_commission_receipt_v1", {
    p_allocation_id: parsed.data.allocationId,
    p_amount_minor: minor,
    p_received_on: parsed.data.receivedOn,
    p_payment_method: parsed.data.method,
    p_reference: parsed.data.reference,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(errorCode(result.error.message, known));
  return { status: "success", code: "MISSION_COMMISSION_RECEIPT_RECORDED" };
}

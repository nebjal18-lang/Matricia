"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { dirhamsToMinor, vatDeclarationInput, vatStatusRefusal, type VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";

const invalid: VatStatusActionState = { status: "error", reason: "VAT_STATUS_DECLARATION_INVALID" };
const declared = z.object({ outcome: z.literal("PROVIDER_VAT_STATUS_DECLARED"), declaration_id: z.string().uuid() });

export async function declareProviderVatStatus(_: VatStatusActionState, form: FormData): Promise<VatStatusActionState> {
  const input = vatDeclarationInput.safeParse({
    organizationId: form.get("organizationId"),
    locale: form.get("locale"),
    key: form.get("idempotencyKey"),
    situation: form.get("situation"),
    effectiveFrom: form.get("effectiveFrom"),
    optionFiledOn: String(form.get("optionFiledOn") ?? ""),
    evidenceId: form.get("evidenceId"),
  });
  if (!input.success || form.get("accuracy") !== "yes") return invalid;
  const turnover: { year: number; turnover_minor: string }[] = [];
  for (const [name, value] of form.entries()) {
    const year = /^turnover_(20\d{2})$/u.exec(name)?.[1];
    if (!year || typeof value !== "string" || value.trim() === "") continue;
    const amount = dirhamsToMinor(value.trim());
    if (amount === null) return invalid;
    turnover.push({ year: Number(year), turnover_minor: amount });
  }
  const { situation } = input.data;
  const exempt = situation === "EXEMPT";
  try {
    const client = await getSupabaseServerClient();
    const user = await client.auth.getUser();
    if (user.error || !user.data.user) return { status: "error", reason: "VAT_STATUS_PROVIDER_SCOPE_DENIED" };
    const result = await client.rpc("declare_provider_vat_status_v1", {
      p_provider_organization_id: input.data.organizationId,
      p_declaration: {
        status: exempt ? "EXEMPT" : "LIABLE",
        person_kind: situation === "LEGAL_ENTITY" ? "LEGAL_ENTITY" : "NATURAL_PERSON",
        liability_basis: exempt ? "" : situation,
        effective_from: input.data.effectiveFrom,
        option_filed_on: situation === "OPTION" ? input.data.optionFiledOn : "",
        previously_liable: form.get("previouslyLiable") === "yes",
        turnover_history: turnover,
        evidence_document_version_id: input.data.evidenceId,
      },
      p_idempotency_key: input.data.key,
      p_correlation_id: randomUUID(),
    });
    if (result.error) return vatStatusRefusal(result.error);
    if (!declared.safeParse(result.data).success) return { status: "error", reason: "FAILED" };
    revalidatePath(`/${input.data.locale}/sous-traitant/statut-tva`);
    return { status: "success" };
  } catch {
    return { status: "error", reason: "FAILED" };
  }
}

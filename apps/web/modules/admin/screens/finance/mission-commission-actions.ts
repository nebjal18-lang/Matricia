"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decideMissionCommissionRule,proposeMissionCommissionRule } from "@/modules/admin/data/mission-commission/repository";
import { missionCommissionCaseCodes,percentToBasisPoints } from "@/modules/admin/data/mission-commission/model";
import { casablancaLocalToIso } from "@/modules/shared/lib/geo/casablanca-time";

const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const base = (form: FormData) => `/${text(form, "locale") === "ar" ? "ar" : "fr"}/administration/finance/regle-commission`;

function done(form: FormData, result: string): never {
  revalidatePath(base(form));
  redirect(`${base(form)}?resultat=${encodeURIComponent(result)}#resultat`);
}

/** Effective date: empty means immediately; a date means 00:00 Casablanca time that day, whatever its offset then. */
function effectiveFrom(value: string): string | null {
  if (!value) return new Date().toISOString();
  return casablancaLocalToIso(`${value}T00:00`);
}

export async function proposeMissionCommissionRuleAction(form: FormData): Promise<void> {
  const rate = percentToBasisPoints(text(form, "rate"));
  const providerClientRate = percentToBasisPoints(text(form, "providerClientRate"));
  const from = effectiveFrom(text(form, "effectiveFrom"));
  if (rate === null || providerClientRate === null) done(form, "RATE_OUT_OF_RANGE");
  if (from === null) done(form, "VALIDATION");
  const cases = Object.fromEntries(missionCommissionCaseCodes.map((code) => [code, {
    franchisee: text(form, `${code}.franchisee`),
    neoxa_jalil: text(form, `${code}.neoxa_jalil`),
    asma_matricia: text(form, `${code}.asma_matricia`),
    inviting_provider: text(form, `${code}.inviting_provider`) || "0",
    denominator: text(form, `${code}.denominator`),
  }]));
  const result = await proposeMissionCommissionRule({
    commissionRateBps: rate,
    providerClientCommissionRateBps: providerClientRate,
    cases,
    feeCategories: form.getAll("feeCategories").join(",").split(/[\s,;]+/).filter(Boolean).map((code) => code.toUpperCase()),
    effectiveFrom: from,
    reason: text(form, "reason"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "PROPOSED" : result.reason);
}

export async function decideMissionCommissionRuleAction(form: FormData): Promise<void> {
  const result = await decideMissionCommissionRule({
    ruleVersionId: text(form, "ruleVersionId"),
    contentHash: text(form, "contentHash"),
    approve: text(form, "decision") === "approve",
    reason: text(form, "reason"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? (result.value.outcome === "MISSION_COMMISSION_RULE_APPROVED" ? "APPROVED" : "REJECTED") : result.reason);
}

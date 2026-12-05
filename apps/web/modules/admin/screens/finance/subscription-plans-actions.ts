"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decideSubscriptionPlan, proposeSubscriptionPlan, type SubscriptionPlanFailure } from "@/modules/admin/data/subscription-plans/repository";
import { parseMoneyInput } from "@/modules/shared/lib/money-input";

export type SubscriptionPlanActionState = { status: "idle" | "success" } | { status: "error"; reason: SubscriptionPlanFailure };
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const reason = z.string().min(10).max(2000);
const key = z.string().uuid();

function refresh(locale: string) {
  revalidatePath(`/${locale}/administration/finance/abonnements`);
  revalidatePath(`/${locale}/abonnements`);
}

export async function proposeSubscriptionPlanAction(_: SubscriptionPlanActionState, form: FormData): Promise<SubscriptionPlanActionState> {
  const locale = text(form, "locale") === "ar" ? "ar" : "fr", currency = text(form, "currency");
  const monthly = parseMoneyInput(text(form, "monthlyPrice"), currency), annual = parseMoneyInput(text(form, "annualPrice"), currency);
  const parsed = z.object({
    planCode: z.enum(["PREMIUM", "GOLD", "PLATINUM"]), currency: z.string().regex(/^[A-Z]{3}$/u),
    monthlyPriceMinor: z.string().regex(/^[0-9]{1,15}$/u), annualPriceMinor: z.string().regex(/^[0-9]{1,15}$/u),
    monthlyCreditGrant: z.string().regex(/^[0-9]{1,8}$/u), coreAllocationBasisPoints: z.coerce.number().int().min(0).max(10000),
    validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u), reason, idempotencyKey: key,
  }).safeParse({ planCode: text(form, "planCode"), currency, monthlyPriceMinor: monthly ?? "", annualPriceMinor: annual ?? "", monthlyCreditGrant: text(form, "monthlyCreditGrant"), coreAllocationBasisPoints: text(form, "coreAllocationBasisPoints"), validFrom: text(form, "validFrom"), reason: text(form, "reason"), idempotencyKey: text(form, "idempotencyKey") });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const result = await proposeSubscriptionPlan(parsed.data);
  if (result.status === "error") return result;
  refresh(locale);
  return { status: "success" };
}

export async function decideSubscriptionPlanAction(_: SubscriptionPlanActionState, form: FormData): Promise<SubscriptionPlanActionState> {
  const locale = text(form, "locale") === "ar" ? "ar" : "fr", approve = text(form, "decision") === "approve";
  if (approve && text(form, "confirmed") !== "on") return { status: "error", reason: "VALIDATION" };
  const parsed = z.object({ proposalId: z.string().uuid(), contentHash: z.string().regex(/^[0-9a-f]{64}$/u), reason, idempotencyKey: key })
    .safeParse({ proposalId: text(form, "proposalId"), contentHash: text(form, "contentHash"), reason: text(form, "reason"), idempotencyKey: text(form, "idempotencyKey") });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const result = await decideSubscriptionPlan({ ...parsed.data, approve });
  if (result.status === "error") return result;
  refresh(locale);
  return { status: "success" };
}

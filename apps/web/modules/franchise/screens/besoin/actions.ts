"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { needCopy, needDomains, readSituations, type NeedQuestionState } from "./model";

const uuid = z.string().uuid();
const locale = z.enum(["fr", "ar"]);
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const failure = (code: string): NeedQuestionState => ({ status: "error", code });
const known = needCopy("fr").results;
/** The database stores the idempotency key as a SHA-256 digest of the one-time key that the form carries. */
const digest = (key: string) => createHash("sha256").update(key).digest("hex");

function errorCode(message: string): string {
  return Object.keys(known).find((code) => code !== "VALIDATION" && code !== "ERROR" && message.includes(code)) ?? "ERROR";
}

async function propose(form: FormData, retired: boolean): Promise<NeedQuestionState> {
  const parsed = z.object({
    locale, franchiseId: uuid, idempotencyKey: uuid,
    questionKey: z.string().regex(/^[a-z0-9]{3,40}$/u),
    domain: z.enum(needDomains),
    reason: z.string().min(10).max(1000),
  }).safeParse({ locale: text(form, "locale"), franchiseId: text(form, "franchiseId"), idempotencyKey: text(form, "idempotencyKey"), questionKey: text(form, "questionKey"), domain: text(form, "domain"), reason: text(form, "reason") });
  if (!parsed.success) return failure("VALIDATION");
  const questionFr = text(form, "questionFr");
  const questionAr = text(form, "questionAr");
  const options = retired ? [] : readSituations((name) => text(form, name));
  if (!retired && (questionFr.length < 10 || questionAr.length < 10 || options.length < 2)) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const result = await client.rpc("propose_franchise_need_question_v1", {
    p_franchise_id: parsed.data.franchiseId,
    p_question_key: parsed.data.questionKey,
    p_domain_id: parsed.data.domain,
    p_question_fr: retired ? text(form, "questionFr") || "Question retirée par le franchisé" : questionFr,
    p_question_ar: retired ? text(form, "questionAr") || "سؤال سحبه صاحب الامتياز" : questionAr,
    p_options: options,
    p_is_retired: retired,
    p_reason: parsed.data.reason,
    p_idempotency_key: digest(parsed.data.idempotencyKey),
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(errorCode(result.error.message));
  revalidatePath(`/${parsed.data.locale}/franchise/besoin`);
  return { status: "success", code: "FRANCHISE_NEED_QUESTION_PROPOSED" };
}

/** A franchise owner or manager proposes a need-evaluation question; Matricia reviews it before it goes live. */
export async function proposeNeedQuestionAction(_: NeedQuestionState, form: FormData): Promise<NeedQuestionState> {
  return propose(form, false);
}

/** Proposes the retirement of a question already online; the retirement is reviewed like any other version. */
export async function retireNeedQuestionAction(_: NeedQuestionState, form: FormData): Promise<NeedQuestionState> {
  return propose(form, true);
}

/** A Matricia administrator, different from the proposer and with MFA, approves or rejects a proposal. */
export async function decideNeedQuestionAction(_: NeedQuestionState, form: FormData): Promise<NeedQuestionState> {
  const parsed = z.object({
    locale, versionId: uuid, idempotencyKey: uuid,
    decision: z.enum(["APPROVED", "REJECTED"]),
    reason: z.string().min(10).max(1000),
  }).safeParse({ locale: text(form, "locale"), versionId: text(form, "versionId"), idempotencyKey: text(form, "idempotencyKey"), decision: text(form, "decision"), reason: text(form, "reason") });
  if (!parsed.success) return failure("VALIDATION");
  const client = await getSupabaseServerClient();
  const result = await client.rpc("decide_franchise_need_question_v1", {
    p_version_id: parsed.data.versionId,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
    p_idempotency_key: digest(parsed.data.idempotencyKey),
    p_correlation_id: randomUUID(),
  });
  if (result.error) return failure(result.error.message.includes("SELF_APPROVAL") ? "FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED" : result.error.message.includes("ALREADY_DECIDED") ? "FRANCHISE_NEED_QUESTION_ALREADY_DECIDED" : "ERROR");
  // No revalidation here: the row keeps its confirmation message until the administrator leaves the page.
  return { status: "success", code: parsed.data.decision };
}

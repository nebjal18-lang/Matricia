"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { thresholdKeys, thresholdsSchema } from "@/modules/admin/data/prediagnostic-rules/model";
import {
  decidePrediagnosticRules,
  loadPrediagnosticRulesDashboard,
  proposePrediagnosticRules,
  rulesWithThresholds,
} from "@/modules/admin/data/prediagnostic-rules/repository";
import { casablancaLocalToIso } from "@/modules/shared/lib/geo/casablanca-time";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const base = (form: FormData) => `/${text(form, "locale") === "ar" ? "ar" : "fr"}/administration/catalogue/prediagnostic`;
/** The form carries a random token; the database expects a 64-hex idempotency key. */
const key = (form: FormData, scope: string) => createHash("sha256").update(`${scope}:${text(form, "requestToken")}`).digest("hex");

function done(form: FormData, result: string, issues?: readonly string[]): never {
  revalidatePath(base(form));
  const detail = issues?.length ? `&controle=${encodeURIComponent(issues.slice(0, 5).join(" | ").slice(0, 600))}` : "";
  redirect(`${base(form)}?resultat=${encodeURIComponent(result)}${detail}#resultat`);
}

/** Effective date: empty means immediately; a date means 00:00 Casablanca time that day, whatever its offset then. */
function effectiveFrom(value: string): string | null {
  if (!value) return new Date().toISOString();
  return casablancaLocalToIso(`${value}T00:00`);
}

async function nextVersionAndLive() {
  const dashboard = await loadPrediagnosticRulesDashboard();
  if (dashboard.status === "error") return dashboard;
  const latest = dashboard.value.versions.reduce((max, row) => Math.max(max, row.version), 0);
  return { status: "success" as const, next: latest + 1, live: dashboard.value.live };
}

export async function proposePrediagnosticThresholdsAction(form: FormData): Promise<void> {
  const thresholds = thresholdsSchema.safeParse(Object.fromEntries(thresholdKeys.map((name) => [name, Number.parseInt(text(form, name), 10)])));
  const from = effectiveFrom(text(form, "effectiveFrom"));
  if (!thresholds.success || from === null) done(form, "VALIDATION");
  const state = await nextVersionAndLive();
  if (state.status === "error") done(form, state.reason);
  if (!state.live) done(form, "UNAVAILABLE");
  const result = await proposePrediagnosticRules({
    rules: rulesWithThresholds(state.live.rules, thresholds.data, state.next),
    effectiveFrom: from,
    reason: text(form, "reason"),
    idempotencyKey: key(form, "thresholds"),
  });
  done(form, result.status === "success" ? "PROPOSED" : result.reason, result.status === "error" ? result.issues : undefined);
}

export async function importPrediagnosticRulesAction(form: FormData): Promise<void> {
  const file = form.get("rules");
  const from = effectiveFrom(text(form, "effectiveFrom"));
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_IMPORT_BYTES || from === null) done(form, "VALIDATION");
  let rules: unknown;
  try {
    rules = JSON.parse(await file.text());
  } catch {
    done(form, "INVALID_RULES", ["JSON illisible"]);
  }
  const result = await proposePrediagnosticRules({ rules, effectiveFrom: from, reason: text(form, "reason"), idempotencyKey: key(form, "import") });
  done(form, result.status === "success" ? "PROPOSED" : result.reason, result.status === "error" ? result.issues : undefined);
}

export async function decidePrediagnosticRulesAction(form: FormData): Promise<void> {
  const decision = text(form, "decision") === "approve" ? "APPROVED" : "REJECTED";
  const from = decision === "APPROVED" ? effectiveFrom(text(form, "effectiveAt")) : null;
  if (decision === "APPROVED" && from === null) done(form, "VALIDATION");
  const result = await decidePrediagnosticRules({
    ruleVersionId: text(form, "ruleVersionId"),
    decision,
    effectiveAt: from,
    reason: text(form, "reason"),
    idempotencyKey: key(form, `decide:${decision}`),
  });
  done(form, result.status === "success" ? result.value.decision : result.reason);
}

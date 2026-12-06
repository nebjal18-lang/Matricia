"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enableSingleAdminBootstrap, revokeSingleAdminBootstrap, type SingleAdminBootstrapFailure } from "@/modules/admin/data/single-admin-bootstrap/repository";

export type SingleAdminBootstrapActionState = { status: "idle" | "success" } | { status: "error"; reason: SingleAdminBootstrapFailure };
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const reason = z.string().min(10).max(2000);
const key = z.string().uuid();

export async function enableSingleAdminBootstrapAction(_: SingleAdminBootstrapActionState, form: FormData): Promise<SingleAdminBootstrapActionState> {
  const locale = text(form, "locale") === "ar" ? "ar" : "fr";
  if (text(form, "confirmed") !== "on") return { status: "error", reason: "VALIDATION" };
  const parsed = z.object({ days: z.coerce.number().int().min(1).max(30), reason, idempotencyKey: key })
    .safeParse({ days: text(form, "days"), reason: text(form, "reason"), idempotencyKey: text(form, "idempotencyKey") });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const result = await enableSingleAdminBootstrap(parsed.data);
  if (result.status === "error") return result;
  revalidatePath(`/${locale}/administration/finance/abonnements`);
  return { status: "success" };
}

export async function revokeSingleAdminBootstrapAction(_: SingleAdminBootstrapActionState, form: FormData): Promise<SingleAdminBootstrapActionState> {
  const locale = text(form, "locale") === "ar" ? "ar" : "fr";
  const parsed = z.object({ reason, idempotencyKey: key }).safeParse({ reason: text(form, "reason"), idempotencyKey: text(form, "idempotencyKey") });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const result = await revokeSingleAdminBootstrap(parsed.data);
  if (result.status === "error") return result;
  revalidatePath(`/${locale}/administration/finance/abonnements`);
  return { status: "success" };
}

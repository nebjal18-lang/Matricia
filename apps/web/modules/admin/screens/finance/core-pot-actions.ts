"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  cancelAdminCorePotPayment,
  closeAdminCorePotPeriod,
  confirmAdminCorePotPayment,
  ingestAdminPlatformCorePotSource,
  openAdminCorePotBook,
  prepareAdminCorePotPayment,
  recordAdminCorePotExpense,
} from "@/modules/admin/data/core-pot/repository";
import { decimalToMinor } from "@/modules/shared/lib/finance/direct-payment";

const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
const base = (form: FormData) => `/${text(form, "locale") === "ar" ? "ar" : "fr"}/administration/finance/caisse-partenaires`;

function done(form: FormData, result: string, counts?: { added: number; failed: number }): never {
  revalidatePath(base(form));
  const query = new URLSearchParams({ resultat: result });
  if (counts) { query.set("n", String(counts.added)); query.set("echecs", String(counts.failed)); }
  redirect(`${base(form)}?${query.toString()}#resultat`);
}

export async function openCorePotAction(form: FormData): Promise<void> {
  if (text(form, "confirmed") !== "on") done(form, "INVALID_INPUT");
  const result = await openAdminCorePotBook({
    organizationId: text(form, "organizationId"),
    ruleVersionId: text(form, "ruleVersionId"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "OPENED" : result.reason);
}

/** Each receipt is its own database transaction; its key is derived from it, so sending it again adds nothing. */
export async function addCorePotReceiptsAction(form: FormData): Promise<void> {
  const bookId = text(form, "bookId");
  const receipts = form.getAll("receipt").filter((value): value is string => typeof value === "string").slice(0, 200);
  if (!receipts.length) done(form, "NOTHING_SELECTED");
  let added = 0, failed = 0, refusal = "INVALID_INPUT";
  for (const receipt of receipts) {
    const [kind, ledgerId = "", journalId = ""] = receipt.split(":");
    const result = await ingestAdminPlatformCorePotSource({
      bookId,
      financialJournalId: journalId,
      ...(kind === "SUBSCRIPTION" ? { creditRevenueLedgerId: ledgerId } : kind === "ENTRY_FEE" ? { franchiseEntryFeeLedgerId: ledgerId } : {}),
      reason: "Encaissement ajouté à la caisse partagée",
      idempotencyKey: `pot-ingest:${bookId}:${kind}:${ledgerId}`,
      correlationId: randomUUID(),
    });
    if (result.status === "success") added += 1;
    else { failed += 1; refusal = result.reason; }
  }
  if (!added) done(form, refusal);
  done(form, failed ? "RECEIPTS_PARTIAL" : "RECEIPTS_ADDED", { added, failed });
}

export async function addCorePotExpenseAction(form: FormData): Promise<void> {
  const amountMinor = decimalToMinor(text(form, "amount"));
  if (amountMinor === null) done(form, "INVALID_AMOUNT");
  const result = await recordAdminCorePotExpense({
    bookId: text(form, "bookId"),
    category: text(form, "category"),
    amountMinor,
    spentOn: text(form, "spentOn"),
    reason: text(form, "reason"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "EXPENSE_ADDED" : result.reason);
}

export async function closeCorePotPeriodAction(form: FormData): Promise<void> {
  const result = await closeAdminCorePotPeriod({
    bookId: text(form, "bookId"),
    periodStart: text(form, "periodStart"),
    periodEnd: text(form, "periodEnd"),
    ruleVersionId: text(form, "ruleVersionId"),
    cutoffAt: text(form, "cutoffAt"),
    reason: text(form, "reason"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "CLOSED" : result.reason);
}

export async function prepareCorePotPaymentAction(form: FormData): Promise<void> {
  const amountMinor = decimalToMinor(text(form, "amount"));
  if (amountMinor === null) done(form, "INVALID_AMOUNT");
  const result = await prepareAdminCorePotPayment({
    bookId: text(form, "bookId"),
    beneficiary: text(form, "beneficiary"),
    amountMinor,
    paidOn: text(form, "paidOn"),
    reference: text(form, "reference"),
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "PAYMENT_PREPARED" : result.reason);
}

export async function cancelCorePotPaymentAction(form: FormData): Promise<void> {
  const result = await cancelAdminCorePotPayment({
    bookId: text(form, "bookId"),
    journalId: text(form, "journalId"),
    reason: text(form, "reason"),
  });
  done(form, result.status === "success" ? "PAYMENT_CANCELLED" : result.reason);
}

export async function confirmCorePotPaymentAction(form: FormData): Promise<void> {
  const proofHash = text(form, "proofHash");
  if (!/^[0-9a-f]{64}$/u.test(proofHash)) done(form, "PROOF_REQUIRED");
  const result = await confirmAdminCorePotPayment({
    bookId: text(form, "bookId"),
    journalId: text(form, "journalId"),
    beneficiary: text(form, "beneficiary"),
    amountMinor: text(form, "amountMinor"),
    reference: text(form, "reference"),
    proofHash,
    idempotencyKey: text(form, "idempotencyKey"),
  });
  done(form, result.status === "success" ? "PAYMENT_CONFIRMED" : result.reason);
}

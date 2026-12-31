import type { Locale } from "@/modules/shared/lib/i18n/locale";

const PREFIX = "MATRICIA_COMMISSION_";
const labels: Record<string, readonly [string, string]> = {
  CASH: ["Commissions encaissées", "العمولات المحصلة"],
  RECEIVABLE: ["Commissions à recevoir", "العمولات المستحقة"],
  REVENUE: ["Revenus de commission", "إيرادات العمولة"],
  TAX: ["TVA sur les commissions", "الضريبة على العمولات"],
};

/** The four commission accounts open by themselves with each sub-contractor. People read their name, never the ledger code. */
export function commissionAccountLabel(code: string, locale: Locale): string {
  const label = code.startsWith(PREFIX) ? labels[code.slice(PREFIX.length).replace(/_[A-Z]{3}$/u, "")] : undefined;
  return label ? label[locale === "ar" ? 1 : 0] : code;
}

export function commissionAccountId(accounts: ReadonlyArray<{ id: string; code: string; currency: string }>, kind: "CASH" | "RECEIVABLE" | "REVENUE" | "TAX", currency: string): string | undefined {
  return accounts.find((account) => account.code === `${PREFIX}${kind}_${currency}`)?.id;
}

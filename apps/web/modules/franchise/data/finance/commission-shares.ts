import { z } from "zod";
import { formatDateCasablanca, formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Franchise share of mission commissions (rule V2). The split is computed and frozen by the database
 * (`allocate_mission_commission_v2`, immutable ledger); this module only reads and explains it.
 * Fractions come from the ledger rows, never from constants: a new validated rule version changes them.
 */
export const COMMISSION_CASES = ["A", "B", "C", "D", "E", "F", "F_FRANCHISE", "PRIME", "PRIME_FRANCHISE"] as const;
export type CommissionCase = (typeof COMMISSION_CASES)[number];

const minor = z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative().safe()]).transform((value) => BigInt(value));
const ledgerRow = z.object({
  beneficiary_code: z.enum(["FRANCHISEE", "NEOXA_JALIL", "ASMA_MATRICIA", "INVITING_PROVIDER"]),
  numerator: z.number().int().nonnegative(),
  denominator: z.number().int().positive(),
  amount_minor: minor,
});
export const commissionAllocationRow = z.object({
  id: z.string().uuid(),
  case_code: z.enum(COMMISSION_CASES),
  price_ex_tax_minor: minor,
  commission_minor: minor,
  fees_minor: minor,
  net_commission_minor: minor,
  currency: z.string().regex(/^[A-Z]{3}$/),
  paid_at: z.string(),
  mission_commission_ledger_entries: z.array(ledgerRow),
});
export type CommissionAllocationRow = z.infer<typeof commissionAllocationRow>;

const CASE_COPY: Record<CommissionCase, { fr: string; ar: string }> = {
  A: { fr: "Votre franchise a amené le client et le sous-traitant.", ar: "امتيازكم جلب العميل والمقاول من الباطن." },
  B: { fr: "Votre franchise a amené le client ou le sous-traitant (un seul des deux).", ar: "امتيازكم جلب العميل أو المقاول من الباطن (أحدهما فقط)." },
  C: { fr: "La mission a été réalisée par votre franchise.", ar: "نفّذ امتيازكم المهمة." },
  D: { fr: "Ni le client ni le sous-traitant n'ont été amenés par une franchise.", ar: "لم يجلب أي امتياز العميل ولا المقاول من الباطن." },
  E: { fr: "Franchise IT : partage à parts égales avec Jalil-NEOXA.", ar: "امتياز تقنية المعلومات: تقاسم بالتساوي مع Jalil-NEOXA." },
  F: { fr: "Client invité par le sous-traitant lui-même : commission réduite, sans part franchise.", ar: "عميل دعاه المقاول من الباطن نفسه: عمولة مخفَّضة دون حصة للامتياز." },
  F_FRANCHISE: { fr: "Client invité par un sous-traitant que votre franchise a amené : commission réduite.", ar: "عميل دعاه مقاول من الباطن جلبه امتيازكم: عمولة مخفَّضة." },
  PRIME: { fr: "Première mission d'un client invité par un autre sous-traitant : prime d'apport versée à ce dernier.", ar: "أول مهمة لعميل دعاه مقاول آخر: منحة الجلب تُصرف لهذا الأخير." },
  PRIME_FRANCHISE: { fr: "Prime d'apport versée au sous-traitant qui a invité le client ; votre franchise a amené le réalisateur.", ar: "منحة جلب للمقاول الذي دعا العميل؛ امتيازكم جلب المنفِّذ." },
};

const IT_INVITATION_COPY = {
  fr: "Mission IT avec un client invité par un sous-traitant : partage à parts égales avec Jalil-NEOXA, après la prime d'apport éventuelle.",
  ar: "مهمة تقنية معلومات مع عميل دعاه مقاول من الباطن: تقاسم بالتساوي مع Jalil-NEOXA بعد منحة الجلب إن وُجدت.",
};

export function commissionCaseExplanation(code: CommissionCase, locale: Locale): string {
  return CASE_COPY[code][locale === "ar" ? "ar" : "fr"];
}

export type CommissionShareLine = {
  id: string;
  paidOn: string;
  caseCode: CommissionCase;
  explanation: string;
  price: string;
  /** Fees deducted before the split; null when none. */
  fees: string | null;
  net: string;
  fraction: string;
  share: string;
};

export type CommissionShareModel = {
  lines: CommissionShareLine[];
  totals: Array<{ currency: string; share: string; net: string; count: number }>;
};

/** Display model of the franchise's frozen commission allocations, newest first. */
export function commissionShareModel(rows: readonly CommissionAllocationRow[], locale: Locale): CommissionShareModel {
  const totals = new Map<string, { share: bigint; net: bigint; count: number }>();
  const lines = [...rows].sort((left, right) => right.paid_at.localeCompare(left.paid_at)).map((row) => {
    const franchisee = row.mission_commission_ledger_entries.find((entry) => entry.beneficiary_code === "FRANCHISEE");
    const shareMinor = franchisee?.amount_minor ?? BigInt(0);
    const total = totals.get(row.currency) ?? { share: BigInt(0), net: BigInt(0), count: 0 };
    totals.set(row.currency, { share: total.share + shareMinor, net: total.net + row.net_commission_minor, count: total.count + 1 });
    return {
      id: row.id,
      paidOn: formatDateCasablanca(row.paid_at, locale),
      caseCode: row.case_code,
      // Only an IT mission gives the franchise a share of a plain invitation case (F or PRIME).
      explanation: (row.case_code === "F" || row.case_code === "PRIME") && franchisee && franchisee.numerator > 0
        ? IT_INVITATION_COPY[locale === "ar" ? "ar" : "fr"]
        : commissionCaseExplanation(row.case_code, locale),
      price: formatMinorAmount(row.price_ex_tax_minor, row.currency, locale),
      fees: row.fees_minor > BigInt(0) ? formatMinorAmount(row.fees_minor, row.currency, locale) : null,
      net: formatMinorAmount(row.net_commission_minor, row.currency, locale),
      fraction: franchisee && franchisee.numerator > 0 ? `${franchisee.numerator}/${franchisee.denominator}` : "0",
      share: formatMinorAmount(shareMinor, row.currency, locale),
    };
  });
  return {
    lines,
    totals: [...totals].map(([currency, total]) => ({ currency, count: total.count, share: formatMinorAmount(total.share, currency, locale), net: formatMinorAmount(total.net, currency, locale) })),
  };
}

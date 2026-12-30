import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** The contract obligation a dispute is about, as people read it. */
export function presentObligation(key: string, locale: Locale): string {
  const known: Record<string, [string, string]> = {
    DELIVERABLE_ACCEPTANCE: ["Acceptation du livrable", "قبول التسليم"],
    MILESTONE_ACCEPTANCE: ["Acceptation du jalon", "قبول المعلم"],
    PAYMENT_RELEASE: ["Libération du paiement", "تحرير الدفع"],
    REASSIGNMENT: ["Réaffectation", "إعادة التعيين"],
    MEDIATION: ["Médiation", "وساطة"],
    DELIVERABLE_QUALITY: ["Qualité du livrable", "جودة التسليم"],
    DELIVERY_DELAY: ["Retard de livraison", "تأخر التسليم"],
    VISUAL_DELAY: ["Retard sur les visuels", "تأخر تسليم العناصر المرئية"],
  };
  const deliverable = /^DELIVERABLE_(\d+)$/u.exec(key);
  if (deliverable) return locale === "ar" ? `التسليم ${deliverable[1]}` : `Livrable ${deliverable[1]}`;
  const hit = known[key];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  return key.replaceAll("_", " ").toLowerCase().replace(/^\w/u, (char) => char.toUpperCase());
}

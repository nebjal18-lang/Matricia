import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const texts: Record<Locale, { label: Record<"FULL" | "PAUSED", string>; action: string }> = {
  fr: {
    label: {
      FULL: "Votre disponibilité générale est « Complet » : aucune demande ne vous est proposée, même pour les services qui ont de la place.",
      PAUSED: "Votre disponibilité générale est « En pause » : aucune demande ne vous est proposée, même pour les services qui ont de la place.",
    },
    action: "Changer ma disponibilité",
  },
  ar: {
    label: {
      FULL: "توفركم العام «مكتمل»: لا يُقترح عليكم أي طلب، حتى بالنسبة للخدمات التي لديها قدرة متاحة.",
      PAUSED: "توفركم العام «متوقف مؤقتا»: لا يُقترح عليكم أي طلب، حتى بالنسبة للخدمات التي لديها قدرة متاحة.",
    },
    action: "تغيير توفري",
  },
};

/** Says why nothing arrives when the provider-wide availability overrides every service. */
export function GlobalAvailabilityNotice({ locale, block, href }: { locale: Locale; block: "FULL" | "PAUSED"; href: string }) {
  return (
    <p className="client-access-note" role="status" data-availability-block={block}>
      {texts[locale].label[block]} <Link href={href} className="client-text-link">{texts[locale].action}</Link>
    </p>
  );
}

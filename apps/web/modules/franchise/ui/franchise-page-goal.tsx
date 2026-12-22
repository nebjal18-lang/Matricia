import Link from "next/link";
import type { ReactNode } from "react";
import type { FranchiseNavKey } from "@/modules/franchise/ui/franchise-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Shared page frame of the franchise space (refonte V2, phase 1): every page states
 * its objective, where the franchisee stands and one next action; empty states say
 * why and link to what unblocks them; long help stays folded.
 */

type Bilingual = { fr: string; ar: string };

/** One-sentence objective per page, from docs/refonte-espace-franchise/PLAN.md (0.1). */
export const FRANCHISE_PAGE_GOALS: Record<FranchiseNavKey, Bilingual> = {
  home: { fr: "Savoir quoi faire aujourd'hui.", ar: "معرفة ما يجب فعله اليوم." },
  library: { fr: "Construire l'offre de diagnostic de votre franchise.", ar: "بناء عرض التشخيص الخاص بامتيازكم." },
  services: { fr: "Définir les services que vos clients peuvent demander.", ar: "تحديد الخدمات التي يمكن لعملائكم طلبها." },
  questionnaires: { fr: "Préparer les questionnaires qui guident le diagnostic.", ar: "إعداد الاستبيانات التي توجّه التشخيص." },
  needs: { fr: "Faire poser à vos clients les bonnes questions sur leur territoire.", ar: "جعل عملائكم يطرحون الأسئلة الصحيحة حول منطقتهم." },
  rules: { fr: "Transformer les réponses en anomalies et recommandations.", ar: "تحويل الإجابات إلى ملاحظات وتوصيات." },
  validations: { fr: "Faire publier vos éléments par Matricia.", ar: "نشر عناصركم من طرف Matricia." },
  perimeter: { fr: "Connaître le périmètre couvert par votre mandat.", ar: "معرفة النطاق الذي يغطيه تفويضكم." },
  network: { fr: "Constituer un réseau de professionnels fiables.", ar: "بناء شبكة من المهنيين الموثوقين." },
  requests: { fr: "Qu'aucune demande client ne reste sans réponse.", ar: "ألّا يبقى أي طلب عميل دون رد." },
  quality: { fr: "Garder un réseau fiable.", ar: "الحفاظ على شبكة موثوقة." },
  performance: { fr: "Suivre les résultats de votre franchise.", ar: "متابعة نتائج امتيازكم." },
  followups: { fr: "Relancer au bon moment les demandes en attente.", ar: "تذكير الطلبات المعلّقة في الوقت المناسب." },
  marketing: { fr: "Faire connaître votre franchise localement.", ar: "التعريف بامتيازكم محليًا." },
  documents: { fr: "Garder vos documents de mandat à jour.", ar: "إبقاء وثائق تفويضكم محيّنة." },
  messages: { fr: "Répondre à votre réseau et à Matricia.", ar: "الرد على شبكتكم وعلى Matricia." },
  governance: { fr: "Connaître les règles qui s'appliquent à votre mandat.", ar: "معرفة القواعد المطبّقة على تفويضكم." },
  finance: { fr: "Comprendre vos relevés et être payé.", ar: "فهم كشوفاتكم والحصول على مستحقاتكم." },
};

export type FranchiseNextAction = { href: string; label: string };

export function FranchiseGoalBanner({ locale, active, status, nextAction }: {
  locale: Locale;
  active: FranchiseNavKey;
  status?: string | undefined;
  nextAction?: FranchiseNextAction | undefined;
}): ReactNode {
  const ar = locale === "ar";
  const goal = FRANCHISE_PAGE_GOALS[active];
  return (
    <section className="franchise-goal" aria-label={ar ? "هدف الصفحة" : "Objectif de la page"}>
      <div className="franchise-goal-item">
        <span className="franchise-goal-label">{ar ? "الهدف" : "Objectif"}</span>
        <p>{ar ? goal.ar : goal.fr}</p>
      </div>
      {status ? (
        <div className="franchise-goal-item">
          <span className="franchise-goal-label">{ar ? "أين وصلتم" : "Où vous en êtes"}</span>
          <p>{status}</p>
        </div>
      ) : null}
      {nextAction ? (
        <div className="franchise-goal-item">
          <span className="franchise-goal-label">{ar ? "الخطوة التالية" : "Prochaine action"}</span>
          <Link href={nextAction.href} className="franchise-tool franchise-tool-primary">{nextAction.label}</Link>
        </div>
      ) : null}
    </section>
  );
}

/** Empty state rule: one « why » sentence and one link to the page that unblocks it. */
export function FranchiseEmptyState({ why, unblock }: { why: string; unblock: FranchiseNextAction }): ReactNode {
  return (
    <div className="franchise-empty" role="status">
      <p>{why}</p>
      <Link href={unblock.href} className="underline">{unblock.label}</Link>
    </div>
  );
}

/** Long help, folded under « Comment ça marche ? ». */
export function FranchiseHowItWorks({ locale, children }: { locale: Locale; children: ReactNode }): ReactNode {
  return (
    <details className="franchise-how">
      <summary>{locale === "ar" ? "كيف يعمل هذا؟" : "Comment ça marche ?"}</summary>
      <div>{children}</div>
    </details>
  );
}

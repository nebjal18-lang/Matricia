import Link from "@/modules/shared/ui/intent-link";
import { ShieldCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { SubscriptionFunding } from "./funding";
export function SubscriptionFundingNotice({ funding, locale, organizationId, showCredits = true }: { funding: SubscriptionFunding | null; locale: "fr" | "ar"; organizationId: string; showCredits?: boolean }) {
  // Carried credit lots are only worth mentioning while credits are exposed.
  if (!showCredits && funding?.status === "NO_ACTIVE_PAID_CYCLE") return null;
  const ar = locale === "ar";
  if (funding?.status === "PAID_CYCLE_VERIFIED" && funding.new_request_admissible)
    return <p className="client-card">{ar ? "تم التحقق من تمويل الدورة الحالية من الدفع الأصلي." : "Le financement de la période actuelle est vérifié depuis son paiement d’origine."}</p>;
  if (funding?.status === "TRIAL_ACTIVE" && funding.new_request_admissible)
    return (
      <p className="client-card">{ar ? "التجربة المفعّلة سارية. حقوقها منفصلة عن حقوق الاشتراك المدفوع." : "L’essai activé est en cours. Ses droits sont distincts des droits d’un abonnement payé."}</p>
    );
  const text = !funding
    ? ar
      ? "تعذر التحقق من حقوق الفترة الحالية. لا تؤكد حالة الاشتراك وحدها أهلية الطلبات الجديدة."
      : "Les droits de la période actuelle n’ont pas pu être vérifiés. Le statut de l’abonnement seul ne confirme pas l’accès à de nouvelles demandes."
    : funding.status === "PAYMENT_FUNDING_REVIEW_REQUIRED"
      ? ar
        ? "يتطلب تمويل الفترة الحالية مراجعة. لا يتيح دفع تجريبي أو مصدر غير متوافق التزامات جديدة، مع الاحتفاظ بالسجل السابق."
        : "Le financement de la période actuelle nécessite une vérification. Un paiement de démonstration ou une source incompatible n’autorise pas de nouveaux engagements ; l’historique est conservé."
      : funding.status === "NO_ACTIVE_PAID_CYCLE"
        ? ar
          ? showCredits ? "لا توجد فترة مدفوعة جارية. يمكن استخدام دفعات الأرصدة المرحّلة الصالحة وفق قواعدها الخاصة." : "لا توجد فترة مدفوعة جارية. لأي سؤال حول حقوقكم، يجيبكم الدعم."
          : showCredits ? "Aucune période payée n’est en cours. Les lots de crédits reportés valides restent utilisables selon leurs propres règles." : "Aucune période payée n’est en cours. Une question sur vos droits ? L’assistance vous répond."
        : ar
          ? "تتطلب الطلبات الجديدة تسوية حالة المؤسسة أو التمويل. راجعوا التفاصيل مع الدعم."
          : "De nouvelles demandes nécessitent une régularisation de l’organisation ou du financement. Consultez l’assistance pour connaître le motif.";
  return (
    <section className="client-card" aria-labelledby="subscription-rights">
      <WorkspaceHeading id="subscription-rights" Icon={ShieldCheck} tone="mint" title={ar ? "حقوقكم الحالية" : "Vos droits en cours"} detail={text}>
        <Link className="client-ghost-link" href={`/${locale}/client/diagnostics/assistance?organizationId=${organizationId}`}>
        {ar ? "التواصل مع الدعم" : "Contacter l’assistance"}
      </Link>
      </WorkspaceHeading>
    </section>
  );
}

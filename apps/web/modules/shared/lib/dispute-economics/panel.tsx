import Link from "@/modules/shared/ui/intent-link";
import { shortReference } from "@/modules/shared/lib/format/display";
import { presentObligation } from "@/modules/shared/lib/disputes/obligation-label";
import { formatMoneyInput } from "@/modules/shared/lib/money-input";
import type { DecisionContext, EconomicContext } from "./model";

export function EconomicRulePanel({ context, locale }: { context: EconomicContext; locale: "fr" | "ar" }) {
  const ar = locale === "ar", rule = context.rule;
  return <section className="ws-panel client-stack" dir={ar ? "rtl" : "ltr"} aria-label={ar ? "ما ينص عليه العقد" : "Ce que le contrat prévoit"}>
    <h3>{ar ? "ما ينص عليه العقد" : "Ce que le contrat prévoit"}</h3>
    {rule ? <><p>{ar ? "مبالغ مكتوبة في العقد الموقع. تُطبق فقط عند «العمل غير مطابق»." : "Montants écrits dans le contrat signé. Ils s’appliquent seulement si le travail n’est pas conforme."}</p><dl className="ws-lines">
      <div><dt>{ar ? "تعويض للعميل" : "Pénalité pour le client"}</dt><dd dir="ltr">{formatMoneyInput(rule.penalty_minor, rule.currency)} {rule.currency}</dd></div>
      <div><dt>{ar ? "عمولة Matricia" : "Commission Matricia"}</dt><dd dir="ltr">{formatMoneyInput(rule.commission_minor, rule.currency)} {rule.currency}</dd></div>
    </dl><p>{ar ? "لا تُصدر أي فاتورة هنا." : "Aucune facture n’est émise ici."}</p></> : <p role="status">{ar ? "لا ينص العقد على تعويض أو عمولة لهذه الحالة. يمكنكم القرار، دون أثر مالي." : "Le contrat ne prévoit ni pénalité ni commission pour ce cas. Vous pouvez décider, sans conséquence financière."}</p>}
    <p className="client-access-note">{ar ? "نسخة العقد" : "Version du contrat"} : <bdi dir="ltr">{shortReference(context.contract_version_id)}</bdi> · {ar ? "الالتزام" : "Obligation"} : <bdi>{presentObligation(context.obligation_key, locale)}</bdi></p>
  </section>;
}
export function DecisionRestriction({ context, locale }: { context: DecisionContext; locale: "fr" | "ar" }) {
  const ar = locale === "ar";
  if (context.status === "error" && context.reason === "UNAUTHENTICATED") return <div role="status" className="admin-banner"><p>{ar ? "انتهت الجلسة. سجل الدخول مجدداً للمتابعة." : "Votre session a expiré. Reconnectez-vous pour poursuivre."}</p><Link href={`/${locale}/connexion`}>{ar ? "تسجيل الدخول" : "Se reconnecter"}</Link></div>;
  const message = context.status === "error" ? context.reason === "MFA_REQUIRED" ? (ar ? "يلزم التحقق بعامل ثانٍ لاتخاذ القرار." : "Le second facteur est requis pour décider.") : context.reason === "UNAVAILABLE" ? (ar ? "تعذر تحميل سياق القرار. أعد تحميل الصفحة للمحاولة مجدداً." : "Le contexte de décision est indisponible. Rechargez la page pour réessayer.") : (ar ? "لا تملك صلاحية اتخاذ هذا القرار." : "Vous ne disposez pas de l’habilitation nécessaire pour décider.") : context.restriction === "PARTY_MEMBER" ? (ar ? "يجب أن يكون المراجع مستقلاً عن شركتي العميل ومقدم الخدمة." : "Le décideur doit être indépendant des sociétés cliente et prestataire.") : context.restriction === "STATE" ? (ar ? "مرحلة هذا الملف لا تسمح بقرار جديد. راجع تاريخه." : "L’état de ce dossier ne permet pas une nouvelle décision. Consultez son historique.") : (ar ? "صلاحية القراءة فقط : القرار مخصص لمراجع مستقل مخول." : "Consultation seule : la décision est réservée à un décideur indépendant habilité.");
  return <div role="status" className="admin-banner"><p>{message}</p>{context.status === "error" && context.reason === "MFA_REQUIRED" ? <Link href={`/${locale}/securite/compte`}>{ar ? "إعداد العامل الثاني" : "Configurer le second facteur"}</Link> : null}</div>;
}

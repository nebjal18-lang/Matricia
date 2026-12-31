import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export function SignedScopePendingNotice({ pending, locale, audience, contractId, query }: {
  pending?: boolean; locale: Locale; audience: "client" | "provider"; contractId: string; query: string;
}) {
  if (!pending) return null;
  const ar = locale === "ar";
  const href = audience === "client"
    ? `/${locale}/client/contrats${query}#contrat-${contractId}`
    : `/${locale}/sous-traitant/contrats/${contractId}${query}`;
  return <aside role="status" dir={ar ? "rtl" : "ltr"} className="client-card space-y-2 border-amber-400">
    <p>{ar ? "ملحق موقّع ينتظر التحضير التشغيلي من العميل. تظل حالة النطاق المنفّذ سابقاً محفوظة؛ ولا تعني اكتمال العمل المضاف بالملحق." : "Un avenant signé attend sa préparation par le client. Le travail déjà fait garde son état ; celui que l’avenant ajoute n’est pas encore terminé."}</p>
    <p>{audience === "client" ? (ar ? "راجع العقد وملحقاته لإعداد الالتزامات الجديدة حسب صلاحياتك." : "Ouvrez le contrat et ses avenants pour préparer les nouvelles obligations.") : (ar ? "تحضير الالتزامات الجديدة من مسؤولية العميل؛ لا تُتاح للمقدّم أي موافقة بدلاً منه." : "Préparer les nouvelles obligations relève du client : vous ne pouvez pas le faire à sa place.")}</p>
    <Link className="client-ghost-link" href={href}>{ar ? "عرض العقد وملحقاته" : "Consulter le contrat et ses avenants"}</Link>
  </aside>;
}

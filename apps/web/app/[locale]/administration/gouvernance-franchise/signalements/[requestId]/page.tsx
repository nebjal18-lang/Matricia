import { notFound } from "next/navigation";
import Link from "@/modules/shared/ui/intent-link";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { GovernanceInspector } from "@/modules/franchise/screens/performance/governance-inspector";
export default async function GovernanceSignalPage({ params }: { params: Promise<{ locale: string; requestId: string }> }) {
  const { locale, requestId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(requestId).success) notFound();
  const ar = locale === "ar";
  const context = await sensitivePageContext({ locale, active: "pilot", path: `gouvernance-franchise/signalements/${requestId}`, title: ar ? "مراجعة إشعار" : "Examen d’un signalement", roles: ["SUPER_ADMIN", "MATRICIA_ADMIN"] });
  if (context.status === "blocked") return context.view;
  return context.wrap(<div className="client-page"><Link className="client-ghost-link w-fit" href={`/${locale}/administration/command-center`}>{ar ? "العودة إلى مركز القيادة" : "Retour au centre de pilotage"}</Link><GovernanceInspector locale={locale} requestId={requestId}/></div>);
}

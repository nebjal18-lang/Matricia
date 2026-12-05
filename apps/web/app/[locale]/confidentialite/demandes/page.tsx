import {notFound} from "next/navigation";
import {isLocale} from "@/modules/shared/lib/i18n/locale";
import {ConnectedAppShell} from "@/modules/shared/ui/connected-app-shell";
import {DsrErasurePanel} from "@/modules/admin/screens/privacy/erasure/panel";
import {DsrRestrictionPanel} from "@/modules/admin/screens/privacy/restrictions/panel";
import {DsrDeliveryScreen} from "@/modules/admin/screens/privacy/delivery/screen";
export default async function MyDataRequestsPage({params, searchParams}: {params: Promise<{locale: string}>; searchParams: Promise<{page?: string}>}) {
  const [{locale}, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  return <ConnectedAppShell locale={locale} currentPath={`/${locale}/confidentialite/demandes`} title={ar ? "طلبات بياناتي وردودي الخاصة" : "Mes demandes de données et réponses privées"} lead={ar ? "تابعوا طلبات الوصول إلى بياناتكم أو تقييدها أو محوها، واطلعوا على الردود الخاصة بكم." : "Suivez vos demandes d’accès, de limitation ou d’effacement de vos données et consultez les réponses qui vous sont destinées."} clientActive="company" providerActive="settings" franchiseActive="governance"><div className="client-stack"><DsrDeliveryScreen locale={locale} staff={false} {...(query.page !== undefined && { page: query.page })}/><DsrRestrictionPanel locale={locale}/><DsrErasurePanel locale={locale}/></div></ConnectedAppShell>;
}

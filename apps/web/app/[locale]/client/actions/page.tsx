import { notFound, permanentRedirect } from "next/navigation";
import { resolveLegacyClientActionsRedirect } from "@/modules/client/ui/client-legacy-routes";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

/** Former "À traiter" page: the inbox is on the home page, approvals under "Mon entreprise". */
export default async function ClientActionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; approvalPage?: string; view?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  permanentRedirect(resolveLegacyClientActionsRedirect(locale, query));
}

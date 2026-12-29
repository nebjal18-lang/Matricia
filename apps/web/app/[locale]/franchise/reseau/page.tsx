import { redirect } from "next/navigation";
import { franchiseLegacyRedirect } from "@/modules/franchise/ui/franchise-nav";
import { normalizeLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("reseau");

/** Former network URL: the professional network now lives at `/franchise/fournisseurs`. */
export default async function FranchiseReseauPage(
  props: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> },
) {
  const [{ locale: rawLocale }, query] = await Promise.all([props.params, props.searchParams]);
  const locale = normalizeLocale(rawLocale);
  redirect(franchiseLegacyRedirect(locale, ["reseau"], query) ?? `/${locale}/franchise/fournisseurs`);
}

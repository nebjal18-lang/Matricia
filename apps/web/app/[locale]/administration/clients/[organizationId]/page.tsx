import { notFound, redirect } from "next/navigation";
import { legacyClientFicheRedirect } from "@/modules/admin/data/spaces/organization-fiche-tabs";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

/** La fiche client est un onglet de la fiche organisation unique. */
export default async function AdminClientFichePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale, organizationId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const selected = typeof query.organizationId === "string" && query.organizationId ? `?organizationId=${encodeURIComponent(query.organizationId)}` : "";
  redirect(legacyClientFicheRedirect(locale, organizationId, selected));
}

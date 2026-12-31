import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { privacyRequestNames } from "@/modules/admin/data/privacy-request-names";
import { adminReadFailure } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { dsrDeliveryConsoleSchema } from "./model";
import { DsrDeliveryPanel } from "./panel";
export async function DsrDeliveryScreen({ locale, staff, page }: { locale: Locale; staff: boolean; page?: string }) {
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: `/${locale}/administration/confidentialite/remise` }));
  const number = Number(page ?? "1");
  const [result, names] = await Promise.all([
    client.rpc("get_dsr_delivery_console_v1", { p_staff: staff, p_page: Number.isSafeInteger(number) && number > 0 ? number : 1 }),
    staff ? client.rpc("get_admin_privacy_console_v1") : null,
  ]);
  const parsed = dsrDeliveryConsoleSchema.safeParse(result.data);
  if (result.error || !parsed.success)
    return <WorkspaceFailure locale={locale} reason={adminReadFailure(result.error)} returnPath={staff ? `/${locale}/administration/confidentialite/remise` : `/${locale}/confidentialite/demandes`} />;
  const keys: Record<string, string> = {};
  for (const request of parsed.data.requests) keys[request.id] = randomUUID();
  return <DsrDeliveryPanel locale={locale} data={parsed.data} staff={staff} actorId={auth.user.id} keys={keys} names={privacyRequestNames(names?.data, locale)} />;
}

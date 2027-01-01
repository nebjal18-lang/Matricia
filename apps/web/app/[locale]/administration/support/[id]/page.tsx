import Link from "@/modules/shared/ui/intent-link";
import { KeyRound } from "lucide-react";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { SupportRevokeForm } from "@/modules/admin/screens/support/revoke-form";

export default async function SupportCasePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(id).success) notFound();
  const c = await getSupabaseServerClient();
  const r = await c.rpc("get_my_admin_support_case_v1", { p_work_item_id: id });
  const parsed = z.object({
    grantId: z.string().uuid(),
    expiresAt: z.string(),
    accessMode: z.string(),
    titleFr: z.string(),
    titleAr: z.string(),
    status: z.string(),
    organization: z.object({ displayName: z.string(), status: z.string() }),
    resource: z.object({ status: z.string() }),
  }).safeParse(r.data);
  const ar = locale === "ar";
  return (
    <AdminModulePage
      locale={locale}
      active="home"
      path={`support/${id}`}
      title={ar ? "وصول مؤقت إلى ملف" : "Accès temporaire à un dossier"}
      lead={ar ? "تشاهدون ملف الزبون خلال المدة المسموح بها فقط." : "Vous lisez le dossier du client seulement pendant la durée autorisée."}
    >
      <div className="client-page">
        {r.error || !parsed.success ? (
          <WorkspaceEmpty Icon={KeyRound} title={ar ? "ليس لديكم وصول مفتوح إلى هذا الملف" : "Vous n’avez pas d’accès ouvert à ce dossier"} detail={ar ? "انتهى الوصول أو أُلغي أو لم يُطلب. افتحوا المهمة لطلب وصول جديد." : "L’accès est terminé, retiré, ou n’a jamais été demandé. Ouvrez la tâche pour en demander un nouveau."}>
            <Link className="admin-primary-cta" href={`/${locale}/administration/command-center#work-${id}`}>{ar ? "فتح المهمة" : "Ouvrir la tâche"}</Link>
            <Link className="admin-soft-cta" href={`/${locale}/administration/command-center`}>{ar ? "عرض كل المهام" : "Voir toutes les tâches"}</Link>
          </WorkspaceEmpty>
        ) : (
          <section className="client-card" aria-labelledby="support-access">
            <WorkspaceHeading id="support-access" Icon={KeyRound} title={ar ? parsed.data.titleAr : parsed.data.titleFr} detail={parsed.data.organization.displayName}>
              <span className="client-status-chip" data-tone="mint">{ar ? "وصول مفتوح" : "Accès ouvert"}</span>
            </WorkspaceHeading>
            <dl className="ws-lines">
              <div><dt>{ar ? "حالة الملف" : "État du dossier"}</dt><dd>{localizeStatus(parsed.data.resource.status, locale)}</dd></div>
              <div><dt>{ar ? "ينتهي الوصول في" : "L’accès se termine le"}</dt><dd><time dateTime={parsed.data.expiresAt}>{formatDateTimeCasablanca(parsed.data.expiresAt, locale)}</time></dd></div>
            </dl>
            <SupportRevokeForm locale={locale} grantId={parsed.data.grantId} workId={id} />
          </section>
        )}
      </div>
    </AdminModulePage>
  );
}

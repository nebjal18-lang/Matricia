import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { LifeBuoy,MessagesSquare,Reply } from "lucide-react";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { AssistanceReply } from "@/modules/admin/screens/assistance/reply";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

export const dynamic = "force-dynamic";

const requestRow = z.object({
  id: z.string().uuid(),
  organization_id: z.string().uuid(),
  created_by: z.string().uuid(),
  subject: z.string(),
  body: z.string(),
  status: z.string(),
  document_ids: z.array(z.string().uuid()),
  consented_at: z.string().nullable(),
  created_at: z.string(),
});
const messageRows = z.array(z.object({ id: z.string().uuid(), actor_user_id: z.string().uuid(), body: z.string(), created_at: z.string() }));

export default async function AssistancePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(id).success) notFound();
  const path = `/${locale}/administration/assistance/${id}`;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: path }));
  const [request, messages] = await Promise.all([
    client.from("client_assistance_requests").select("id,organization_id,created_by,subject,body,status,document_ids,consented_at,created_at").eq("id", id).maybeSingle(),
    client.from("client_assistance_messages").select("id,actor_user_id,body,created_at").eq("request_id", id).order("created_at"),
  ]);
  const parsed = requestRow.safeParse(request.data);
  const feed = messageRows.safeParse(messages.data);
  const ar = locale === "ar";
  const t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const failed = Boolean(request.error || messages.error || !feed.success || (request.data && !parsed.success));
  const item = parsed.success ? parsed.data : null;
  const closed = item?.status === "CLOSED";
  return (
    <AdminModulePage
      locale={locale}
      active="settings"
      path={`assistance/${id}`}
      title={t("Demande d’aide d’un client", "طلب مساعدة من عميل")}
      lead={t("Lisez sa demande, puis répondez-lui ici.", "اقرأوا طلبه ثم أجيبوه هنا.")}
    >
      {failed || !item || !feed.success ? (
        // An unreadable request and one the client did not share look the same on purpose.
        <WorkspaceFailure locale={locale} reason={failed ? "UNAVAILABLE" : "FORBIDDEN"} returnPath={path} supportReference="ADMIN-ASSISTANCE" />
      ) : (
        <div className="client-page client-stack">
          <section className="client-card" aria-labelledby="assistance-request">
            <WorkspaceHeading id="assistance-request" Icon={LifeBuoy} tone="coral" title={item.subject} detail={t(`Envoyée le ${formatDateTimeCasablanca(item.created_at, locale)}`, `أرسلت في ${formatDateTimeCasablanca(item.created_at, locale)}`)}>
              <span className="client-status-chip" data-tone={closed ? "mint" : "peach"}>{workflowStatusLabel(item.status, locale)}</span>
            </WorkspaceHeading>
            <p className="whitespace-pre-wrap" dir="auto">{item.body}</p>
            <div className="ws-actions">
              <Link href={`/${locale}/administration/entreprises/${item.organization_id}`} className="admin-soft-cta">{t("Voir l’entreprise", "عرض المؤسسة")}</Link>
              {item.consented_at
                ? item.document_ids.map((document, index) => (
                    <a key={document} href={`/api/client/assistance/${id}/documents/${document}`} className="admin-soft-cta">{t("Document partagé", "وثيقة مشتركة")} {index + 1}</a>
                  ))
                : null}
            </div>
          </section>
          <section className="client-card" aria-labelledby="assistance-thread">
            <WorkspaceHeading id="assistance-thread" Icon={MessagesSquare} title={t("Échanges", "المراسلات")} {...(feed.data.length ? {} : { detail: t("Aucune réponse envoyée pour le moment.", "لم يرسل أي جواب بعد.") })} />
            {feed.data.length ? (
              <ol className="client-feed">
                {feed.data.map((message) => (
                  <li key={message.id}>
                    <span>
                      <strong>{message.actor_user_id === item.created_by ? t("Le client", "العميل") : "Matricia"}</strong>
                      <small><time dateTime={message.created_at}>{formatDateTimeCasablanca(message.created_at, locale)}</time></small>
                      <span className="whitespace-pre-wrap" dir="auto">{message.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </section>
          {closed ? null : (
            <section className="client-card" aria-labelledby="assistance-answer">
              <WorkspaceHeading id="assistance-answer" Icon={Reply} tone="mint" title={t("Répondre au client", "الرد على العميل")} detail={t("Le client lit votre réponse dans son espace.", "يقرأ العميل جوابكم في فضائه.")} />
              <AssistanceReply id={id} locale={locale} requestKey={randomUUID()} />
            </section>
          )}
        </div>
      )}
    </AdminModulePage>
  );
}

import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { readAllPages } from "@/modules/client/data/pagination";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { Inbox,LifeBuoy,Sparkles } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { HumanAssistanceForm,HumanReplyForm,WithdrawAssistanceConsent,type HumanRequest } from "@/modules/client/screens/diagnostics/assistance/human-forms";
import { loadClientDocumentVault } from "@/modules/client/data/documents/server-repository";
import { AssistancePanel } from "@/modules/client/screens/diagnostics/assistance/assistance-panel";
import { getAssistanceMessages } from "@/modules/client/screens/diagnostics/assistance/messages";
import { createServerAssistedIntelligenceRepository } from "@/modules/shared/lib/assisted-intelligence/server-repository";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
export default async function AssistancePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; requestId?: string; page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics/assistance` }));
  const client = await getSupabaseServerClient();
  const actor = (await client.auth.getUser()).data.user!;
  const page = Math.min(100000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const [requests, vault, intelligence] = await Promise.all([
    client
      .from("client_assistance_requests")
      .select("id,subject,body,status,row_version,document_ids,created_by,updated_at,consent_revoked_at")
      .eq("organization_id", space.selectedOrganizationId)
      .order("updated_at", { ascending: false })
      .order("id")
      .range((page - 1) * 20, page * 20),
    loadClientDocumentVault(space.selectedOrganizationId),
    (await createServerAssistedIntelligenceRepository()).dashboard(),
  ]);
  const selection = query.requestId
    ? await client
        .from("client_assistance_requests")
        .select("id,subject,body,status,row_version,document_ids,created_by,updated_at,consent_revoked_at")
        .eq("organization_id", space.selectedOrganizationId)
        .eq("id", query.requestId)
        .maybeSingle()
    : null;
  const selected = selection?.data ?? undefined;
  if (query.requestId && !selected && !selection?.error) notFound();
  const messages = selected
    ? await readAllPages((from, to) =>
        client.from("client_assistance_messages").select("id,actor_user_id,body,created_at").eq("request_id", selected.id).order("created_at").order("id").range(from, to),
      )
    : null;
  const labels =
    locale === "fr"
      ? { DRAFT: "Brouillon", SUBMITTED: "Envoyée au conseiller", ASSIGNED: "En cours de traitement", CLOSED: "Clôturée" }
      : { DRAFT: "مسودة", SUBMITTED: "أرسل إلى المستشار", ASSIGNED: "قيد المعالجة", CLOSED: "مغلق" };
  const date = casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", { dateStyle: "medium", timeStyle: "short" });
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="needs"
      title={locale === "fr" ? "Demander une assistance" : "طلب مساعدة"}
      lead={locale === "fr" ? "Un conseiller lit votre question et vous répond ici." : "يقرأ مستشار سؤالكم ويجيبكم هنا."}
    >
      <main className="client-page client-stack">
        {requests.error || selection?.error ? (
          <p role="alert">{locale === "fr" ? "Les demandes sont momentanément indisponibles. Rechargez pour réessayer." : "الطلبات غير متاحة مؤقتاً. أعيدوا التحميل للمحاولة."}</p>
        ) : (
          <>
            {vault.status === "error" ? (
              <p role="alert">
                {locale === "fr"
                  ? "Les pièces du coffre sont momentanément indisponibles. Vérifiez le coffre avant de joindre un document."
                  : "مستندات الخزنة غير متاحة مؤقتاً. تحققوا من الخزنة قبل إرفاق مستند."}
              </p>
            ) : null}
            <section className="client-card" aria-labelledby="assistance-title">
              <WorkspaceHeading id="assistance-title" Icon={LifeBuoy} title={selected?.subject ?? (locale === "fr" ? "Nouvelle demande à un conseiller" : "طلب جديد إلى مستشار")}>{selected ? <span className="client-status-chip" data-tone="sky">{labels[selected.status as keyof typeof labels]}</span> : null}</WorkspaceHeading>
              {!selected || selected.status === "DRAFT" ? (
                selected && selected.created_by !== actor.id ? (
                  <p>{locale === "fr" ? "Seul l’auteur peut modifier ce brouillon." : "يمكن للمؤلف فقط تعديل المسودة."}</p>
                ) : (
                  <HumanAssistanceForm
                    key={`${selected?.id ?? "new"}:${selected?.row_version ?? 0}`}
                    locale={locale}
                    organizationId={space.selectedOrganizationId}
                    {...(selected ? { request: selected as HumanRequest } : {})}
                    documents={vault.status === "success" ? vault.value.documents.filter((document) => document.status === "VERIFIED" && document.scanStatus === "CLEAN" && document.scanResultId) : []}
                    keyValue={randomUUID()}
                  />
                )
              ) : (
                <>
                  <p role="status">
                    {selected.consent_revoked_at ? (locale === "fr" ? "Autorisation retirée — demande clôturée" : "تم سحب الإذن وإغلاق الطلب") : labels[selected.status as keyof typeof labels]}
                  </p>
                  <p className="whitespace-pre-wrap">{selected.body}</p>
                  <ul>
                    {selected.document_ids.map((id: string) => (
                      <li key={id}>
                        <a className="client-text-link" href={selected.consent_revoked_at ? `/api/client/documents/${id}` : `/api/client/assistance/${selected.id}/documents/${id}`}>
                          {vault.status === "success" ? (vault.value.documents.find((document) => document.id === id)?.fileName ?? id.slice(0, 8)) : id.slice(0, 8)}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {messages?.error ? (
                    <p role="alert">{locale === "fr" ? "Échanges indisponibles." : "المحادثة غير متاحة."}</p>
                  ) : (
                    <ol className="ws-timeline">
                      {(messages?.data ?? []).map((m) => (
                        <li key={m.id} data-state="done">
                          <strong>{m.actor_user_id === actor.id ? (locale === "fr" ? "Vous" : "أنتم") : locale === "fr" ? "Conseiller ou membre habilité" : "مستشار أو عضو مخول"}</strong>
                          <time >{date.format(new Date(m.created_at))}</time>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  {selected.status !== "CLOSED" && selected.created_by === actor.id ? <HumanReplyForm locale={locale} requestId={selected.id} keyValue={randomUUID()} /> : null}
                  {selected.created_by === actor.id && !selected.consent_revoked_at ? (
                    <WithdrawAssistanceConsent locale={locale} requestId={selected.id} version={selected.row_version} keyValue={randomUUID()} />
                  ) : null}
                </>
              )}
            </section>
            <section className="client-card" aria-labelledby="assistance-list">
              <WorkspaceHeading id="assistance-list" Icon={Inbox} tone="peach" title={locale === "fr" ? "Vos demandes d’assistance" : "طلبات المساعدة"} {...(requests.data?.length ? {} : { detail: locale === "fr" ? "Aucune demande pour le moment." : "لا توجد طلبات بعد." })}>
                {selected ? <Link className="client-ghost-link" href={`/${locale}/client/diagnostics/assistance${space.selectedQuery}`}>
                  {locale === "fr" ? "Créer une autre demande" : "إنشاء طلب آخر"}
                </Link> : null}
                <Link className="client-ghost-link" href={`/${locale}/messagerie${space.selectedQuery}`}>{locale === "fr" ? "Mes messages" : "رسائلي"}</Link>
              </WorkspaceHeading>
              <ul className="client-feed">
                {(requests.data ?? []).slice(0, 20).map((r) => (
                  <li key={r.id}><span><strong>{r.subject}</strong><small>{date.format(new Date(r.updated_at))}</small></span><span className="client-status-chip" data-tone="sky">{labels[r.status as keyof typeof labels]}</span><Link className="client-ghost-link" href={`/${locale}/client/diagnostics/assistance${space.selectedQuery}&requestId=${r.id}`}>{locale === "fr" ? "Ouvrir" : "فتح"}</Link></li>
                ))}
              </ul>
              <nav className="workspace-pager" aria-label={locale === "fr" ? "Pages des demandes d’assistance" : "صفحات طلبات المساعدة"}>
                {page > 1 ? <Link href={`${space.selectedQuery}&page=${page - 1}`}>{locale === "fr" ? "Précédent" : "السابق"}</Link> : null}
                {(requests.data?.length ?? 0) > 20 ? <Link href={`${space.selectedQuery}&page=${page + 1}`}>{locale === "fr" ? "Suivant" : "التالي"}</Link> : null}
              </nav>
              
            </section>
          </>
        )}
        {intelligence.status === "success" ? (
          <WorkspaceDisclosure Icon={Sparkles} title={locale === "fr" ? "Suggestions de l’analyse automatique" : "اقتراحات التحليل الآلي"} detail={locale === "fr" ? "Indépendantes de votre échange avec le conseiller. Vous les acceptez ou les refusez." : "مستقلة عن محادثتكم مع المستشار. تقبلونها أو ترفضونها."}>
            <AssistancePanel
              dashboard={intelligence.value}
              locale={locale}
              messages={getAssistanceMessages(locale)}
              keys={{ analysis: randomUUID(), similarity: randomUUID(), decisions: Object.fromEntries(intelligence.value.suggestions.map((s) => [s.id, randomUUID()])) }}
            />
          </WorkspaceDisclosure>
        ) : null}
      </main>
    </ClientAppShell>
  );
}

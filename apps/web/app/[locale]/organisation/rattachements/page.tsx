import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { Building2,Send,UserCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { joinWorkspaceSchema } from "./model";
import { JoinDecisionForm,JoinRequestForm } from "./forms";
export default async function JoinPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const client = await getSupabaseServerClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect(connexionHref(locale, { next: `/${locale}/organisation/rattachements` }));
  const page = Math.max(1, Math.min(100000, Number.parseInt(query.page ?? "1", 10) || 1)),
    r = await client.rpc("get_organization_join_workspace_v1", { p_organization_id: query.organizationId ?? null, p_page: page }),
    p = joinWorkspaceSchema.safeParse(r.data),
    fr = locale === "fr";
  const href = (next: number) => `/${locale}/organisation/rattachements?${new URLSearchParams({ page: String(next), ...(query.organizationId ? { organizationId: query.organizationId } : {}) })}`;
  return (
    <ConnectedAppShell
      clientActive="company"
      providerActive="company"
      franchiseActive="governance"
      locale={locale}
      {...(query.organizationId !== undefined && { organizationId: query.organizationId })}
      title={fr ? "Rattachement à une entreprise" : "الانضمام إلى مؤسسة"}
      lead={fr ? "Demandez un accès ou examinez les demandes adressées à votre entreprise." : "اطلبوا صلاحية الوصول أو راجعوا الطلبات الموجهة إلى مؤسستكم."}
    >
      <main className="client-page client-stack">
        <p className="provider-breadcrumb"><Link className="client-text-link" href={`/${locale}/organisation`}>
          {fr ? "Mon entreprise" : "مؤسستي"}
        </Link></p>
        <section className="client-card" aria-labelledby="join-title">
          <WorkspaceHeading id="join-title" Icon={Building2} title={fr ? "Rejoindre une entreprise" : "الانضمام إلى مؤسسة"} detail={fr ? "Donnez son ICE. Son propriétaire décide de votre accès." : "أدخلوا معرفها الموحد. يقرر مالكها صلاحية وصولكم."} />
          <JoinRequestForm locale={locale} keyValue={randomUUID()} />
        </section>
        {r.error || !p.success ? (
          <p role="alert" className="client-access-note">{fr ? "Les demandes ne sont pas disponibles. Une session renforcée est nécessaire ; réessayez ensuite." : "الطلبات غير متاحة. يلزم استعمال جلسة معززة ثم المحاولة مجدداً."}</p>
        ) : (
          <>
            <section className="client-card" aria-labelledby="join-mine-title">
              <WorkspaceHeading id="join-mine-title" Icon={Send} tone="peach" title={fr ? "Mes demandes" : "طلباتي"} {...(p.data.my_total === 0 ? { detail: fr ? "Aucune demande enregistrée." : "لا يوجد طلب مسجل." } : {})} />
              {p.data.my_requests.length ? <ul className="client-feed">{p.data.my_requests.map((item) => (<li key={item.id}><span><strong>{workflowStatusLabel(item.status, locale)}</strong><small>{casablancaDateFormat(fr ? "fr-MA" : "ar-MA", { dateStyle: "medium" }).format(new Date(item.created_at))}</small></span></li>))}</ul> : null}
            </section>
            <section className="client-card" aria-labelledby="join-review-title">
              <WorkspaceHeading id="join-review-title" Icon={UserCheck} tone="coral" title={fr ? "Demandes à décider en tant que propriétaire" : "طلبات يقرر فيها مالك المؤسسة"} {...(p.data.review_total === 0 ? { detail: fr ? "Aucune demande à décider pour les entreprises que vous possédez." : "لا يوجد طلب ينتظر قراركم في المؤسسات التي تملكونها." } : {})} />
              {p.data.review_requests.length ? <div className="ws-cards">
              {p.data.review_requests.map((item) => (
                <article key={item.id}>
                  <h3>{item.organization_name}</h3>
                  <p dir="ltr">{item.requester_email}</p>
                  <p className="whitespace-pre-wrap">{item.message}</p>
                  <p>{fr ? "Droit proposé : lecture uniquement." : "الصلاحية المقترحة: القراءة فقط."}</p>
                  <JoinDecisionForm locale={locale} keyValue={randomUUID()} request={item} />
                </article>
              ))}</div> : null}
            </section>
            <nav className="workspace-pager" aria-label={fr ? "Pages des demandes" : "صفحات الطلبات"}>
              {page > 1 ? (
                <Link className="client-ghost-link" href={href(page - 1)}>
                  {fr ? "Précédent" : "السابق"}
                </Link>
              ) : null}
              {Math.max(p.data.my_total, p.data.review_total) > page * 25 ? (
                <Link className="client-ghost-link" href={href(page + 1)}>
                  {fr ? "Suivant" : "التالي"}
                </Link>
              ) : null}
            </nav>
          </>
        )}
      </main>
    </ConnectedAppShell>
  );
}

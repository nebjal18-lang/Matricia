import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowRightLeft,CopyCheck,History,TriangleAlert } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { consoleSchema,contextSchema,mergeBlockerLabel,uuid } from "./model";
import { MergeDecisionForm,PrepareMergeForm,MergeExceptionForm } from "./forms";
export default async function MergePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string; source?: string; target?: string; request?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/fusion-organisations` }));
  const client = await getSupabaseServerClient(),
    fr = locale === "fr",
    page = Math.max(1, Math.min(100000, Number.parseInt(query.page ?? "1", 10) || 1)),
    needle = (query.q ?? "").trim().slice(0, 200);
  const r = await client.rpc("get_organization_merge_console_v1", { p_query: needle, p_page: page, p_request_id: uuid.safeParse(query.request).success ? query.request : null }),
    console = consoleSchema.safeParse(r.data);
  const contextResult =
      uuid.safeParse(query.source).success && uuid.safeParse(query.target).success && query.source !== query.target
        ? await client.rpc("get_organization_merge_context_v1", { p_source_organization_id: query.source, p_target_organization_id: query.target })
        : null,
    context = contextSchema.safeParse(contextResult?.data);
  const self = (next: number) =>
    `/${locale}/administration/fusion-organisations?${new URLSearchParams({ q: needle, page: String(next), ...(query.source ? { source: query.source } : {}), ...(query.target ? { target: query.target } : {}), ...(query.request ? { request: query.request } : {}) })}`;
  const options = console.success ? [...console.data.organizations] : [];
  if (context.success) for (const item of [context.data.source, context.data.target]) if (!options.some((x) => x.id === item.id)) options.push(item);
  const visible = selectAdminOrganizations(options, { id: (o) => o.id, testAccounts: await loadTestAccounts() }).visible;
  const hasMore = console.success && Math.max(console.data.total, console.data.request_total, console.data.exception_total) > page * 25;
  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      actorCurrent="orgs"
      alternateHref={self(page).replace(`/${locale}/`, `/${fr ? "ar" : "fr"}/`)}
      title={fr ? "Entreprises en double" : "مؤسسات مكررة"}
      lead={fr ? "Ranger une fiche créée deux fois, avec une preuve et l’accord d’une autre personne." : "أرشفة سجل أُنشئ مرتين، بإثبات وموافقة شخص آخر."}
    >
      <div className="client-page client-stack">
        <ol className="ws-steps">
          <li>{fr ? "Choisissez la fiche en double et celle à garder." : "اختاروا السجل المكرر والسجل المطلوب الاحتفاظ به."}</li>
          <li>{fr ? "Joignez le document qui prouve que c’est la même entreprise." : "أرفقوا الوثيقة التي تثبت أنها المؤسسة نفسها."}</li>
          <li>{fr ? "Une autre personne confirme : la fiche en double est rangée, rien d’autre ne bouge." : "يؤكد شخص آخر: يُؤرشف السجل المكرر ولا يتغير شيء آخر."}</li>
        </ol>
        {r.error || !console.success ? (
          <p role="alert">
            {fr ? "Accès refusé : reconnectez-vous avec votre code de sécurité, ou demandez les droits de gouvernance." : "الواجهة غير متاحة أو الوصول غير كافٍ. تلزم جلسة معززة ودور حوكمة."}
          </p>
        ) : (
          <>
            <section className="client-card client-stack" aria-labelledby="merge-choice">
              <WorkspaceHeading id="merge-choice" Icon={CopyCheck} title={fr ? "Choisir les deux fiches" : "اختيار السجلين"} detail={fr ? "Les entreprises affichées viennent de votre recherche." : "المؤسسات المعروضة هي نتيجة بحثكم."} />
              <form method="get" className="ws-form" data-inline>
                <WorkspaceField id="merge-search" label={fr ? "Nom ou ICE" : "الاسم أو المعرف الموحد"}>
                  <input id="merge-search" type="search" name="q" defaultValue={needle} maxLength={200} />
                </WorkspaceField>
                <div className="ws-form__foot"><button className="admin-soft-cta" type="submit">{fr ? "Rechercher" : "بحث"}</button></div>
              </form>
              <form method="get" className="ws-form">
                <input type="hidden" name="q" value={needle} />
                {([["source", fr ? "Fiche en double, à ranger" : "السجل المكرر المراد أرشفته", query.source], ["target", fr ? "Fiche à garder" : "السجل المراد الاحتفاظ به", query.target]] as const).map(([name, label, value]) => (
                  <WorkspaceField key={name} id={`merge-${name}`} label={label}>
                    <select id={`merge-${name}`} name={name} required defaultValue={value ?? ""}>
                      <option value="">{fr ? "Choisir une entreprise" : "اختيار مؤسسة"}</option>
                      {visible.map((o) => <option key={o.id} value={o.id}>{o.display_name} · {o.ice ? `ICE ${o.ice}` : fr ? "sans ICE" : "دون معرف موحد"}</option>)}
                    </select>
                  </WorkspaceField>
                ))}
                <div className="ws-form__foot"><button className="admin-primary-cta" type="submit">{fr ? "Comparer les deux fiches" : "مقارنة السجلين"}</button></div>
              </form>
            </section>
            {page > 1 || hasMore ? (
              <nav className="workspace-pager" aria-label={fr ? "Pages des entreprises" : "صفحات المؤسسات"}>
                {page > 1 ? <Link className="admin-soft-cta" href={self(page - 1)}>{fr ? "Précédent" : "السابق"}</Link> : null}
                <span>{fr ? "Page" : "صفحة"} {page}</span>
                {hasMore ? <Link className="admin-soft-cta" href={self(page + 1)}>{fr ? "Suivant" : "التالي"}</Link> : null}
              </nav>
            ) : null}
            {contextResult && (contextResult.error || !context.success) ? (
              <p role="alert">{fr ? "Impossible de lire ce rapprochement. Vérifiez les deux organisations." : "تعذرت قراءة ملف الدمج. تحققوا من المؤسستين."}</p>
            ) : context.success ? (
              <section className="client-card client-stack" aria-labelledby="merge-compare">
                <WorkspaceHeading id="merge-compare" Icon={ArrowRightLeft} tone="peach" title={fr ? "Comparaison" : "المقارنة"} detail={context.data.blockers.length ? (fr ? "Ces deux fiches ne peuvent pas être rapprochées directement." : "لا يمكن دمج هذين السجلين مباشرة.") : fr ? "Rien ne s’oppose au rapprochement." : "لا مانع من الدمج."} />
                <table className="client-space-table">
                  <thead><tr><th scope="col"><span className="sr-only">{fr ? "Donnée" : "البيان"}</span></th><th scope="col">{fr ? "En double" : "المكرر"}</th><th scope="col">{fr ? "À garder" : "المحتفظ به"}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{fr ? "Nom légal" : "الاسم القانوني"}</th><td>{context.data.source.legal_name}</td><td>{context.data.target.legal_name}</td></tr>
                    <tr><th scope="row">ICE</th><td>{context.data.source.ice ?? "—"}</td><td>{context.data.target.ice ?? "—"}</td></tr>
                  </tbody>
                </table>
                {context.data.blockers.length ? (
                  <div className="client-stack">
                    <ul role="alert" className="client-access-note">
                      {context.data.blockers.map((code) => (
                        <li key={code}>{mergeBlockerLabel(code, locale)}</li>
                      ))}
                    </ul>
                    <MergeExceptionForm context={context.data} locale={locale} keyValue={randomUUID()} />
                  </div>
                ) : (
                  <PrepareMergeForm context={context.data} locale={locale} keyValue={randomUUID()} />
                )}
              </section>
            ) : null}
            <WorkspaceDisclosure id="exceptions" Icon={TriangleAlert} tone="coral" title={fr ? "Cas particuliers" : "الحالات الخاصة"} detail={console.data.exceptions.length ? (fr ? `${console.data.exceptions.length} dossier(s) à étudier à part.` : `ملفات للدراسة على حدة: ${console.data.exceptions.length}.`) : fr ? "Aucun." : "لا شيء."} open={console.data.exceptions.length > 0}>
              {console.data.exceptions.length === 0 ? (
                <p>{fr ? "Les fiches qui ont déjà des contrats ou des paiements arrivent ici." : "تصل هنا السجلات التي لها عقود أو مدفوعات."}</p>
              ) : (
                console.data.exceptions.map((item) => (
                  <article className="ws-panel" key={item.id}>
                    <h3>
                      {item.context_snapshot.source.legal_name} → {item.context_snapshot.target.legal_name}
                    </h3>
                    <p>
                      {item.status === "OPEN"
                        ? fr
                          ? "À étudier. Rien n’a été modifié."
                          : "مراجعة مفتوحة؛ لم ينفذ أي دمج."
                        : fr
                          ? "Réglé : la fiche en double est rangée."
                          : "تمت أرشفة السجل المكرر غير المستخدم بقرار مستقل منفذ فعلياً."}
                    </p>
                    <p className="whitespace-pre-wrap">{item.reason}</p>
                    <ul>
                      {item.context_snapshot.blockers.map((code) => (
                        <li key={code}>{mergeBlockerLabel(code, locale)}</li>
                      ))}
                    </ul>
                  </article>
                ))
              )}
            </WorkspaceDisclosure>
            <section className="client-card client-stack" aria-labelledby="merge-requests">
              <WorkspaceHeading id="merge-requests" Icon={History} tone="mint" title={fr ? "Rapprochements demandés" : "طلبات الدمج"} />
              {console.data.requests.length === 0 ? (
                <p>{fr ? "Aucune demande pour le moment." : "لا طلبات حالياً."}</p>
              ) : (
                console.data.requests.map((request) => (
                  <article key={request.id} className="ws-panel">
                    <h3>
                      {request.context_snapshot.source.legal_name} → {request.context_snapshot.target.legal_name}
                    </h3>
                    <p>
                      {request.status === "EXECUTED"
                        ? fr
                          ? "Fiche en double rangée."
                          : "تمت أرشفة السجل المكرر مع الحفاظ على العلاقات الأصلية."
                        : request.status === "REJECTED"
                          ? fr
                            ? "Rapprochement refusé."
                            : "تم رفض الدمج."
                          : fr
                            ? "En attente de l’accord d’une autre personne."
                            : "في انتظار قرار مستقل."}
                    </p>
                    <p>{request.legal_reference}</p>
                    <p className="whitespace-pre-wrap">{request.reason}</p>
                    <a className="admin-soft-cta" href={request.proof_snapshot.download_path}>
                      {fr ? "Ouvrir la preuve" : "فتح الإثبات"} : {request.proof_snapshot.title}
                    </a>
                    {request.status === "PENDING_APPROVAL" && request.prepared_by !== console.data.actor_user_id ? (
                      <MergeDecisionForm request={request} locale={locale} keyValue={randomUUID()} />
                    ) : request.status === "PENDING_APPROVAL" ? (
                      <p>{fr ? "Vous avez préparé ce dossier : une autre personne doit le confirmer." : "لا يمكن لمعد الملف اعتماده بنفسه."}</p>
                    ) : null}
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </AdminAppShell>
  );
}

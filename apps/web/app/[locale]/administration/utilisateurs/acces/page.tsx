import { CheckCircle2,KeyRound,ListChecks } from "lucide-react";
import { adminReadFailure } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { accountActionLabel,accountReviewQueueSchema } from "@/modules/admin/screens/account-access/model";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
export default async function AccountAccessReviews({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string}>}){
 const[{locale},query]=await Promise.all([params,searchParams]);if(!isLocale(locale))notFound();
 const ar=locale==="ar",space=await resolveAdminSpace({locale});
 if(space.status==="unauthenticated")redirect(connexionHref(locale,{next:`/${locale}/administration/utilisateurs/acces`}));
 const page=/^[1-9][0-9]{0,5}$/u.test(query.page??"")?Math.min(100000,Number(query.page)):1;
 const result=await(await getSupabaseServerClient()).rpc("list_platform_account_change_reviews_v1",{p_page:page});
 const parsed=accountReviewQueueSchema.safeParse(result.data),data=!result.error&&parsed.success?parsed.data:null;
 const title=ar?"طلبات الوصول":"Demandes d’accès";
 return <AdminAppShell locale={locale}selectedQuery={space.selectedQuery}selectedOrganizationId={space.selectedOrganizationId}userEmail={space.userEmail}active="actors"actorCurrent="permissions"searchAction={`/${locale}/administration/utilisateurs`}searchPlaceholder={ar?"البحث عن حساب":"Rechercher un compte"}alternateHref={`/${ar?"fr":"ar"}/administration/utilisateurs/acces?page=${page}`}crumb={<AdminCrumb locale={locale}query={space.selectedQuery}items={[{href:`/${locale}/administration/utilisateurs`,label:ar?"المستخدمون":"Utilisateurs"},{label:title}]}/>}title={title}lead={ar?"وافقوا على تغييرات الحسابات التي طلبها مسؤول آخر أو ارفضوها.":"Approuvez ou refusez les changements de compte demandés par un autre administrateur."}>
 <div className="client-page">
  {!data ? <WorkspaceFailure locale={locale} reason={adminReadFailure(result.error)} returnPath={`/${locale}/administration/utilisateurs/acces`} /> : <>
    <WorkspaceFigures title={ar ? "الأرقام الأساسية" : "Chiffres clés"} items={[{ id: "waiting", label: ar ? "طلبات تنتظر القرار" : "Demandes à décider", value: data.total, tone: data.total ? "peach" : "mint", Icon: KeyRound }]} />
    {data.rows.length === 0 ? <>
      <WorkspaceEmpty Icon={CheckCircle2} title={ar ? "لا يوجد طلب ينتظر القرار" : "Aucune demande à décider"} detail={ar ? "تصل الطلبات هنا عندما يغير مسؤول دوراً أو يعلق حساباً." : "Une demande arrive ici quand un administrateur change un rôle ou suspend un compte."}><Link className="admin-primary-cta" href={`/${locale}/administration/utilisateurs`}>{ar ? "عرض الحسابات" : "Voir les comptes"}</Link></WorkspaceEmpty>
      <section className="client-card" aria-labelledby="access-steps"><WorkspaceHeading id="access-steps" Icon={ListChecks} tone="mint" title={ar ? "كيف يتغير وصول حساب" : "Comment un accès change"} /><ol className="ws-steps">{(ar ? ["يفتح مسؤول حساباً ويطلب التغيير مع السبب.", "يظهر الطلب هنا.", "يوافق مسؤول ثانٍ أو يرفض.", "يُطبق التغيير فوراً ويُسجل في سجل التدقيق."] : ["Un administrateur ouvre un compte et demande le changement, avec son motif.", "La demande s’affiche ici.", "Un deuxième administrateur approuve ou refuse.", "Le changement s’applique aussitôt et reste dans le journal d’audit."]).map((step) => <li key={step}>{step}</li>)}</ol></section>
    </> : <section className="client-card" aria-labelledby="access-list"><WorkspaceHeading id="access-list" Icon={KeyRound} tone="peach" title={ar ? "للقرار" : "À décider"} /><ul className="ws-cards">{data.rows.map((request) => <li key={request.id}><div className="ws-cards__head"><h3>{accountActionLabel(request.action, ar)}</h3>{request.role_code ? <span className="client-status-chip" data-tone="violet">{localizeStatus(request.role_code, locale)}</span> : null}</div><p>{request.reason}</p><Link className="admin-primary-cta" href={`/${locale}/administration/utilisateurs/${request.user_id}/roles#account-request-${request.id}`}>{ar ? "فحص الطلب" : "Examiner la demande"}</Link></li>)}</ul></section>}
    {page > 1 || data.has_next ? <nav className="workspace-pager" aria-label={ar ? "صفحات الطلبات" : "Pages des demandes"}>{page > 1 ? <Link rel="prev" href={`?page=${page - 1}`}>{ar ? "السابق" : "Précédent"}</Link> : null}<span>{ar ? "الصفحة" : "Page"} {page}</span>{data.has_next ? <Link rel="next" href={`?page=${page + 1}`}>{ar ? "التالي" : "Suivant"}</Link> : null}</nav> : null}
  </>}
 </div></AdminAppShell>;
}

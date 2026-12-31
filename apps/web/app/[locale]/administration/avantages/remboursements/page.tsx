import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminReviewQueue } from "@/modules/admin/ui/admin-review-queue";
import { Undo2 } from "lucide-react";
import { loadBenefitRefunds } from "@/modules/client/screens/benefit-refunds/data";
import { BenefitRefundCard } from "@/modules/client/screens/benefit-refunds/panel";
export default async function BenefitRefundReview({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string;organizationId?:string}>}){
 const{locale}=await params,q=await searchParams;if(!isLocale(locale))notFound();
 const parsed=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),organizationId:z.string().uuid().optional()}).safeParse(q);if(!parsed.success)notFound();
 const c=await getSupabaseServerClient(),{data:auth}=await c.auth.getUser();if(!auth.user)redirect(connexionHref(locale,{next:`/${locale}/administration/avantages/remboursements`}));
 const ar=locale==="ar",result=await loadBenefitRefunds(parsed.data.organizationId??null,parsed.data.page),href=(page:number)=>`/${locale}/administration/avantages/remboursements?page=${page}${parsed.data.organizationId?`&organizationId=${parsed.data.organizationId}`:""}`;
 const base=`/${locale}/administration`;
 return <AdminModulePage locale={locale} active="finance" path="avantages/remboursements" title={ar?"استرجاع أرصدة المزايا":"Remboursements d’avantages"} lead={ar?"يطلب عميل استعادة أرصدة استُعملت في ميزة لم تُنفذ كما ينبغي. أنتم تقررون.":"Un client demande à récupérer les crédits d’un avantage mal rendu. Vous décidez."}>
  <div className="client-page">
   <AdminReviewQueue locale={locale} Icon={Undo2} total={result?Number(result.total).toLocaleString(ar?"ar-MA-u-nu-latn":"fr-FR"):"—"} page={result?.page??1} hasNext={result?.has_next??false} href={href} failedPath={result?undefined:href(parsed.data.page)} copy={ar?{
    figure:"طلبات الاسترجاع",listTitle:"الطلبات",listLead:"تعود الأرصدة المقبولة إلى رصيد العميل بنفس تاريخ انتهاء الصلاحية.",
    emptyTitle:"لا يوجد طلب استرجاع",emptyLead:"لا يوجد قرار مطلوب منكم اليوم.",
    steps:["يستعمل العميل أرصدته في ميزة.","لا تُنفذ الخدمة كما ينبغي، فيطلب استرجاع أرصدته من صفحة مزاياه.","يظهر الطلب هنا مع سببه، ويوافق عليه المسؤول المالي أو يرفضه.","عند الموافقة تعود الأرصدة إلى العميل ويُلغى الإيراد المرتبط بها."],
    links:[{href:`${base}/avantages/livraisons`,label:"متابعة تنفيذ المزايا"},{href:`${base}/finance/credits`,label:"عرض الأرصدة"}]}
   :{
    figure:"Demandes de remboursement",listTitle:"Demandes",listLead:"Les crédits acceptés reviennent au client avec leur date d’expiration d’origine.",
    emptyTitle:"Aucune demande de remboursement",emptyLead:"Aucune décision ne vous attend aujourd’hui.",
    steps:["Le client utilise ses crédits pour un avantage.","Le service n’est pas rendu comme prévu : il demande ses crédits depuis la page de ses avantages.","La demande s’affiche ici avec son motif ; un responsable financier l’accepte ou la refuse.","Si elle est acceptée, les crédits reviennent au client et le revenu correspondant est annulé."],
    links:[{href:`${base}/avantages/livraisons`,label:"Suivre les avantages en cours"},{href:`${base}/finance/credits`,label:"Voir les crédits"}]}}>
    {(result?.rows??[]).map(row=><BenefitRefundCard key={row.id} row={row} locale={locale} requestKey={randomUUID()} finance/>)}
   </AdminReviewQueue>
  </div>
 </AdminModulePage>;
}

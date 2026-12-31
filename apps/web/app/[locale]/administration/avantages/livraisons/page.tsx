import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminReviewQueue } from "@/modules/admin/ui/admin-review-queue";
import { Gift } from "lucide-react";

import { loadBenefitFulfillment } from "@/modules/shared/lib/benefit-fulfillment/data";
import { BenefitFulfillmentCard } from "@/modules/shared/lib/benefit-fulfillment/panel";
export default async function BenefitOperations({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string;organizationId?:string}>}){
 const{locale}=await params,q=await searchParams;if(!isLocale(locale))notFound();
 const parsed=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),organizationId:z.string().uuid().optional()}).safeParse(q);if(!parsed.success)notFound();
 const client=await getSupabaseServerClient();const{data:auth}=await client.auth.getUser();if(!auth.user)redirect(connexionHref(locale,{next:`/${locale}/administration/avantages/livraisons`}));
 const result=await loadBenefitFulfillment(locale,parsed.data.organizationId??null,parsed.data.page),ar=locale==="ar";
 const href=(page:number)=>`/${locale}/administration/avantages/livraisons?page=${page}${parsed.data.organizationId?`&organizationId=${parsed.data.organizationId}`:""}`;
 const base=`/${locale}/administration`;
 return <AdminModulePage locale={locale} active="finance" path="avantages/livraisons" title={ar?"تنفيذ المزايا":"Avantages en cours"} lead={ar?"المزايا التي حجزها العملاء: الموعد، التنفيذ، ثم تأكيد الاستلام.":"Les avantages réservés par les clients : rendez-vous, exécution, puis réception confirmée."}>
  <div className="client-page">
   <AdminReviewQueue locale={locale} Icon={Gift} total={result?Number(result.total).toLocaleString(ar?"ar-MA-u-nu-latn":"fr-FR"):"—"} page={result?.page??1} hasNext={result?.has_next??false} href={href} failedPath={result?undefined:href(parsed.data.page)} copy={ar?{
    figure:"مزايا محجوزة",listTitle:"المزايا",listLead:"لا تُحتسب الأرصدة إلا بعد أن يؤكد العميل الاستلام.",
    emptyTitle:"لا توجد ميزة محجوزة",emptyLead:"لم يحجز أي عميل ميزة إلى الآن.",
    steps:["يحجز العميل ميزة بأرصدته.","يحدد الفريق موعداً ثم ينفذ الخدمة ويقدم تقريراً.","يؤكد العميل الاستلام أو يرفضه.","بعد التأكيد فقط تُحتسب الأرصدة."],
    links:[{href:`${base}/finance/offres`,label:"عرض العروض المتاحة"},{href:`${base}/avantages/regles`,label:"قواعد المزايا"}]}
   :{
    figure:"Avantages réservés",listTitle:"Avantages",listLead:"Les crédits ne sont consommés qu’après la réception confirmée par le client.",
    emptyTitle:"Aucun avantage réservé",emptyLead:"Aucun client n’a encore réservé d’avantage.",
    steps:["Le client réserve un avantage avec ses crédits.","L’équipe fixe un rendez-vous, réalise le service et dépose un compte rendu.","Le client confirme la réception, ou la refuse.","Les crédits sont consommés seulement après cette confirmation."],
    links:[{href:`${base}/finance/offres`,label:"Voir les offres disponibles"},{href:`${base}/avantages/regles`,label:"Règles des avantages"}]}}>
    {(result?.rows??[]).map(row=><BenefitFulfillmentCard key={row.id} row={row} locale={locale} requestKey={randomUUID()} admin/>)}
   </AdminReviewQueue>
  </div>
 </AdminModulePage>;
}

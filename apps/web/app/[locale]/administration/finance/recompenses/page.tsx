import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { adminReadFailure,sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { ReferralRewardQueuePanel } from "@/modules/admin/screens/referral-rewards/panel";
import { referralRewardQueueSchema } from "@/modules/admin/screens/referral-rewards/model";
import { referralRewardMessages } from "@/modules/admin/screens/referral-rewards/messages";
export default async function ReferralRewardsPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string}>}){
 const[{locale},query]=await Promise.all([params,searchParams]);if(!isLocale(locale))notFound();
 const parsed=z.coerce.number().int().min(1).max(100000).safeParse(query.page??1);if(!parsed.success)notFound();const page=parsed.data,m=referralRewardMessages(locale);
 const context=await sensitivePageContext({locale,active:"finance",path:`finance/recompenses?page=${page}`,title:m.title,lead:m.lead,roles:["SUPER_ADMIN","MATRICIA_ADMIN","FINANCE_MANAGER","COMPLIANCE_MANAGER"]});
 if(context.status==="blocked")return context.view;
 const response=await context.access.client.rpc("list_admin_client_referral_reward_queue_v1",{p_page:page,p_limit:25});
 const data=response.error?null:referralRewardQueueSchema.safeParse(response.data);
 return context.wrap(<div className="client-page">{data?.success?<ReferralRewardQueuePanel locale={locale} data={data.data} m={m}/>:<WorkspaceFailure locale={locale} reason={adminReadFailure(response.error)} returnPath={context.selfPath} supportReference="REFERRAL-REWARDS"/>}</div>);
}

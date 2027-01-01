import Link from "@/modules/shared/ui/intent-link";
import { Building2 } from "lucide-react";
import { redirect, unstable_rethrow } from "next/navigation";
import { listInvitations } from "@/app/[locale]/invitations/actions";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { SpaceSnapshot } from "@/modules/admin/data/spaces/space-data";
import { AdminReadError } from "@/modules/admin/ui/admin-read-error";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { InviteUserForm } from "./actor-forms";
import { createAdminInvitationFormDefaults } from "./invitation-defaults";

export async function ProviderInvitationWorkspace({ locale, query, snapshot }: { locale:Locale;query:string;snapshot:SpaceSnapshot }) {
  const ar=locale==="ar";
  const href=`/${locale}/administration/providers/nouvelle${query}`;
  const invitation = await listInvitations().catch(error=>{unstable_rethrow(error);return {status:"error" as const,reason:"UNAVAILABLE" as const};});
  if(invitation.status==="error") {
    if(invitation.reason==="UNAUTHENTICATED") redirect(connexionHref(locale,{next:href}));
    return <div className="client-page"><AdminReadError locale={locale} reason="UNAVAILABLE" retryHref={href}/></div>;
  }
  const organizations=[...new Map(snapshot.rows.filter(row=>row.organizationId).map(row=>[row.organizationId!,{id:row.organizationId!,displayName:row.title}])).values()];
  const selectedOrganization=new URLSearchParams(query).get("organizationId");
  return <div className="client-page">
    {organizations.length ? <InviteUserForm {...createAdminInvitationFormDefaults()} locale={locale} query={query} organizations={organizations} eligibleIds={invitation.organizations.map(org=>org.id)} defaultOrganizationId={selectedOrganization && organizations.some(org=>org.id===selectedOrganization)?selectedOrganization:""} defaultRole="PROVIDER_VIEWER" roleFamily="PROVIDER"/> : <section className="client-card"><WorkspaceEmpty Icon={Building2} title={ar ? "أنشئوا المؤسسة أولاً" : "Créez d’abord l’entreprise"} detail={ar ? "تتم دعوة شخص إلى مؤسسة موجودة." : "On invite une personne dans une entreprise qui existe déjà."} /></section>}
    <p><Link className="client-text-link" href={`/${locale}/administration/entreprises/nouvelle${query}`}>{ar ? "المؤسسة غير موجودة في القائمة؟ أنشئوها" : "L’entreprise n’est pas dans la liste ? Créez-la"}</Link></p>
  </div>;
}

import{randomUUID}from"node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { MailX } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("invitations");
import{notFound,redirect}from"next/navigation";
import{z}from"zod";
import{isLocale}from"@/modules/shared/lib/i18n/locale";
import{connexionHref}from"@/modules/shared/lib/auth/connexion-href";
import{getSupabaseServerClient}from"@/modules/shared/lib/supabase/server";
import{resolveFranchiseSpace}from"@/modules/franchise/data/spaces/context";
import{previewFranchiseInvitation}from"@/modules/franchise/screens/gouvernance/invitation-activation-actions";
import{FranchiseInvitationActivationForm}from"@/modules/franchise/screens/gouvernance/invitation-activation-form";
import{FranchiseAppShell}from"@/modules/franchise/ui/franchise-app-shell";

export default async function FranchiseInvitationPage({params}:{params:Promise<{locale:string;invitationId:string}>}){
  const{locale,invitationId}=await params;
  if(!isLocale(locale)||!z.string().uuid().safeParse(invitationId).success)notFound();
  const client=await getSupabaseServerClient();
  const user=await client.auth.getUser();
  if(!user.data.user)redirect(connexionHref(locale,{next:`/${locale}/franchise/invitations/${invitationId}`}));
  const space=await resolveFranchiseSpace({locale});
  if(space.status==="unauthenticated")redirect(connexionHref(locale,{next:`/${locale}/franchise/invitations/${invitationId}`}));
  const preview=await previewFranchiseInvitation(invitationId);
  const ar=locale==="ar";
  return (
    <FranchiseAppShell languagePath={`/${locale}/franchise/invitations/${invitationId}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="governance" title={ar?"دعوتكم لتولي امتياز":"Votre invitation à un mandat"} lead={ar?"اقرأوا الشروط، ثم اقبلوا بالرمز المستلم.":"Lisez les conditions, puis acceptez avec le code reçu."}>
      <main className="client-page" dir={ar?"rtl":"ltr"}>
        {preview
          ? <FranchiseInvitationActivationForm locale={locale} keyValue={randomUUID()} initialPreview={preview}/>
          : <WorkspaceEmpty Icon={MailX} title={ar?"هذه الدعوة غير متاحة":"Cette invitation n’est pas disponible"} detail={ar?"ربما أُرسلت إلى حساب آخر، أو انتهت صلاحيتها.":"Elle a pu être envoyée à un autre compte, ou elle a expiré."}><Link href={`/${locale}/franchise/gouvernance${space.selectedQuery}`} className="client-ghost-link">{ar?"تفويضي":"Mon mandat"}</Link></WorkspaceEmpty>}
      </main>
    </FranchiseAppShell>
  );
}

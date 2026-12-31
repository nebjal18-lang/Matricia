import type { Metadata } from "next";
import Link from "@/modules/shared/ui/intent-link";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { signatureSetupSchema } from "@/modules/shared/lib/signature-setup/model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { SignatureSetupPanel } from "@/modules/shared/ui/signature-setup/panel";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageTitleMetadata(params, { fr: "Préparer la signature", ar: "إعداد التوقيع" });
}

export default async function ContractSignatureSetupPage({ params }: { params: Promise<{ locale: string; contractId: string }> }) {
  const { locale, contractId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(contractId).success) notFound();
  const path = `/${locale}/signatures/contrat/${contractId}`;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: path }));
  const read = await client.rpc("get_contract_signature_setup_v1", { p_contract_id: contractId });
  if (read.error?.code === "42501") notFound();
  const setup = signatureSetupSchema.safeParse(read.data);
  const ar = locale === "ar";
  const back = setup.success && setup.data.side === "PROVIDER" ? `/${locale}/sous-traitant/contrats` : `/${locale}/client/contrats`;
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={path}
      {...(setup.success ? { workspace: setup.data.side === "PROVIDER" ? "provider" : "client" } : {})}
      title={ar ? "إعداد توقيع العقد" : "Préparer la signature du contrat"}
      lead={ar ? "الوثيقة، ثم الموقعون، ثم صلاحياتهم، ثم الإرسال." : "Le document, les signataires, leurs pouvoirs, puis l’envoi."}
      clientActive="contracts"
      providerActive="contracts"
      franchiseActive="governance"
    >
      <div className="client-page" dir={ar ? "rtl" : "ltr"}>
        <Link href={back} className="client-text-link">{ar ? "العودة إلى العقود" : "Retour aux contrats"}</Link>
        {read.error || !setup.success
          ? <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={path} />
          : <SignatureSetupPanel setup={setup.data} locale={locale} />}
      </div>
    </ConnectedAppShell>
  );
}

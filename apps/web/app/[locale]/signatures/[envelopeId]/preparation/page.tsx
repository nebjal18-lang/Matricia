import Link from "@/modules/shared/ui/intent-link";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { PreparationReadError, readSignerPreparation } from "@/modules/shared/lib/signer-preparation/repository";
import { SignerPreparationPanel } from "@/modules/shared/ui/signer-preparation/panel";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
export const dynamic = "force-dynamic";
export default async function SignerPreparationPage({ params }: { params: Promise<{ locale: string; envelopeId: string }> }) {
  const { locale, envelopeId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(envelopeId).success) notFound();
  const path = `/${locale}/signatures/${envelopeId}/preparation`;
  let initial;
  try { initial = await readSignerPreparation(envelopeId); }
  catch (error) {
    if (error instanceof PreparationReadError && error.code === "UNAUTHENTICATED") redirect(connexionHref(locale,{next:path}));
    if (error instanceof PreparationReadError && error.code === "NOT_FOUND") notFound();

  }
  const ar = locale === "ar";
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={path}
      title={ar ? "إعداد توقيعي" : "Préparer ma signature"}
      lead={ar ? "راجعوا الوثيقة، أدخلوا هويتكم، ثم اختاروا مكان توقيعكم." : "Lisez le document, donnez votre identité, puis choisissez où signer."}
      clientActive="contracts"
      providerActive="contracts"
      franchiseActive="governance"
    >
      <div className="client-page" dir={ar ? "rtl" : "ltr"}>
        <Link href={`/${locale}/signatures/preparation`} className="client-text-link">{ar ? "توقيعاتي" : "Mes signatures"}</Link>
        {initial ? <SignerPreparationPanel initial={initial} locale={locale} /> : <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={path} />}
      </div>
    </ConnectedAppShell>
  );
}

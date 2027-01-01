import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import Link from "@/modules/shared/ui/intent-link";
import { PenLine } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { PreparationReadError,readSignerPreparations } from "@/modules/shared/lib/signer-preparation/repository";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
export const dynamic = "force-dynamic";
export default async function MySignaturePreparationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar",
    path = `/${locale}/signatures/preparation`;
  let rows;
  try {
    rows = await readSignerPreparations();
  } catch (error) {
    if (error instanceof PreparationReadError && error.code === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: path }));
  }
  const content = rows ? (
    rows.length ? (
      <ul className="ws-cards">
        {rows.map((row) => (
          <li key={row.envelopeId} className="client-card">
            <div className="ws-cards__head"><h2>{row.amendmentId ? (ar ? "ملحق للتوقيع" : "Avenant à signer") : ar ? "عقد للتوقيع" : "Contrat à signer"}</h2><span className="client-status-chip" data-tone={row.configured ? "mint" : "coral"}>{row.configured ? (ar ? "جاهز" : "Prêt") : ar ? "للإعداد" : "À préparer"}</span></div>
            <p>
              {row.configured
                ? ar
                  ? "تم إعداد هويتكم ومواضع توقيعكم."
                  : "Votre identité et vos emplacements sont préparés."
                : ar
                  ? "يلزم إدخال هويتكم واختيار مواضع التوقيع."
                  : "Votre identité et vos emplacements restent à préparer."}
            </p>
            <p><small>
              {ar ? "مرجع العقد" : "Référence du contrat"} <bdi dir="ltr">{row.contractId.slice(0, 8).toUpperCase()}</bdi>
            </small></p>
            <Link href={`/${locale}/signatures/${row.envelopeId}/preparation`} className="client-cta">
              {row.canConfigure ? (ar ? "إعداد توقيعي" : "Préparer ma signature") : ar ? "قراءة إعدادي" : "Consulter ma préparation"}
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <WorkspaceEmpty Icon={PenLine} title={ar ? "لا شيء للتوقيع حاليا" : "Rien à signer pour le moment"} detail={ar ? "يظهر المستند هنا عندما تعينون موقعا لعقد أو ملحق." : "Un document apparaît ici quand vous êtes désigné signataire d’un contrat ou d’un avenant."}>
        <Link href={`/${locale}/tableau-de-bord`} className="client-ghost-link">{ar ? "العودة إلى الاستقبال" : "Retour à l’accueil"}</Link>
      </WorkspaceEmpty>
    )
  ) : (
    <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={path} />
  );
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={path}
      title={ar ? "إعداد توقيعاتي" : "Préparer mes signatures"}
      lead={
        ar
          ? "تحققوا من هويتكم وموضع توقيعكم قبل التوقيع."
          : "Vérifiez votre identité et l’emplacement de votre signature avant de signer."
      }
      clientActive="contracts"
      providerActive="contracts"
      franchiseActive="governance"
    >
      {content}
    </ConnectedAppShell>
  );
}

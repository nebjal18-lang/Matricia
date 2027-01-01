import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "@/modules/shared/ui/intent-link";
import { Scale } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { getProviderDisputeMessages } from "@/modules/provider/screens/litiges/messages";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Nouveau litige", ar: "نزاع جديد" });
}

export default async function ProviderNewDisputePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const path = `/${locale}/sous-traitant/litiges`;
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `${path}/nouveau` }));
  const messages = getProviderDisputeMessages(locale);
  const blocked = providerContextReadState(space, query.organizationId);
  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="disputes"
      title={messages.title}
      lead={messages.intro}
    >
      <main className="client-page">
        {blocked ? (
          <ProviderReadState locale={locale} state={blocked} retryHref={`${path}${space.selectedQuery}`} />
        ) : (
          <WorkspaceEmpty Icon={Scale} title={locale === "ar" ? "العميل هو من يفتح النزاع" : "C’est le client qui ouvre un litige"} detail={locale === "ar" ? "إذا فُتح ملف، تردون عليه من قائمة النزاعات. قبل ذلك، راسلوا عميلكم." : "Quand un dossier est ouvert, vous y répondez depuis la liste des litiges. Avant cela, écrivez à votre client."}>
            <Link href={`${path}${space.selectedQuery}`} className="client-cta">{locale === "ar" ? "العودة إلى النزاعات" : "Voir mes litiges"}</Link>
            <Link href={`/${locale}/sous-traitant/messages${space.selectedQuery}`} className="client-ghost-link">{locale === "ar" ? "مراسلة العميل" : "Écrire au client"}</Link>
          </WorkspaceEmpty>
        )}
      </main>
    </ProviderAppShell>
  );
}

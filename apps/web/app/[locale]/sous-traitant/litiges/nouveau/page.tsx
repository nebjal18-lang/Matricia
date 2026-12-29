import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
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

export default async function ProviderNewDisputePage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const path = `/${locale}/sous-traitant/litiges`;
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `${path}/nouveau` }));
  const messages = getProviderDisputeMessages(locale);
  const blocked = providerContextReadState(space, query.organizationId);
  return <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="disputes" title={messages.title} lead={messages.intro}><main className="client-page">
    {blocked ? <ProviderReadState locale={locale} state={blocked} retryHref={`${path}${space.selectedQuery}`} /> : <section className="client-card" role="status">
      <h2>{locale === "ar" ? "فتح نزاع جديد" : "Ouvrir un nouveau litige"}</h2>
      <p>{locale === "ar" ? "يفتح العميل النزاع المرتبط بالمهمة. إذا فُتح ملف، يمكنكم الرد عليه من قائمة النزاعات." : "L’ouverture d’un litige lié à une mission revient au client. Lorsqu’un dossier est ouvert, vous pouvez y répondre depuis la liste des litiges."}</p>
      <Link href={`${path}${space.selectedQuery}`} className="client-cta">{locale === "ar" ? "العودة إلى النزاعات" : "Retour aux litiges"}</Link>
    </section>}
  </main></ProviderAppShell>;
}

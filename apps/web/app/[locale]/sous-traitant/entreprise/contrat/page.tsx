import { readableDate } from "@/modules/shared/lib/format/readable";
import { FileText,ShieldCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderHowItWorks } from "@/modules/provider/screens/home/how-it-works";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadProviderDashboard } from "@/modules/provider/data/qualification/repository";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { computeProviderQualificationProgress,type ProviderPartnerContractState } from "@/modules/provider/data/qualification/progress";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Contrat partenaire", ar: "عقد الشراكة" });
}

export default async function ProviderPartnerContractPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/entreprise/contrat` }));
  const contextState = providerContextReadState(space, query.organizationId);
  const ar = locale === "ar";
  const copy = ar
    ? {
        title: "عقد الشراكة مع ماتريسيا",
        lead: "يحدد عقد الشراكة شروط عملكم مع ماتريسيا.",
        status: "حالة العقد",
        proofs: "نسختكم من العقد",
        empty: "لم تودعوا أي نسخة هنا.",
        emptySigned: "سجلت ماتريسيا توقيعكم. يمكنكم إضافة نسختكم هنا، وهي اختيارية.",
        add: "إضافة نسخة",
        contact: "التواصل مع ماتريسيا للتوقيع",
        error: "تعذر تحميل العقد.",
      }
    : {
        title: "Contrat partenaire Matricia",
        lead: "Le contrat partenaire fixe les conditions de votre collaboration avec Matricia.",
        status: "Statut du contrat",
        proofs: "Votre copie du contrat",
        empty: "Vous n’avez déposé aucune copie ici.",
        emptySigned: "Matricia a enregistré votre signature. Vous pouvez ajouter votre copie ici, c’est facultatif.",
        add: "Ajouter une copie",
        contact: "Contacter Matricia pour signer",
        error: "Impossible de charger le contrat.",
      };
  const effect: Record<ProviderPartnerContractState, string> = ar
    ? {
        signed: "العقد ساري.",
        pending: "التوقيع قيد المعالجة لدى ماتريسيا.",
        to_sign: "بدون عقد موقع، لا تتلقون طلبات.",
        required_for_new: "تستمر مهامكم الجارية. وقعوا العقد لتلقي طلبات جديدة.",
        expired: "انتهى العقد. جددوه لتلقي طلبات جديدة.",
      }
    : {
        signed: "Le contrat est en vigueur.",
        pending: "La signature est en cours de traitement par Matricia.",
        to_sign: "Sans contrat signé, vous ne recevez pas de demandes.",
        required_for_new: "Vos missions en cours continuent. Signez le contrat pour recevoir de nouvelles demandes.",
        expired: "Le contrat a expiré. Renouvelez-le pour recevoir de nouvelles demandes.",
      };
  if (contextState) {
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="company"
        title={copy.title}
        lead={copy.lead}
      >
        <ProviderReadState
          locale={locale}
          organizations={space.organizations}
          state={contextState}
          retryHref={`/${locale}/sous-traitant/entreprise/contrat${space.selectedQuery}`}
          reason={space.readError ?? undefined}
        />
      </ProviderAppShell>
    );
  }
  const result = await loadProviderDashboard(space.selectedOrganizationId ?? undefined);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/entreprise/contrat` }));
  if (result.status === "error") {
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="company"
        title={copy.title}
        lead={copy.lead}
      >
        <ProviderReadState
          locale={locale}
          state={result.reason === "NO_PROVIDER_ORGANIZATION" ? "no-organization" : "unavailable"}
          retryHref={`/${locale}/sous-traitant/entreprise/contrat${space.selectedQuery}`}
          reason={result.reason}
        />
      </ProviderAppShell>
    );
  }
  const profile = result.dashboard.profile;
  const proofs = result.dashboard.documents.filter((item) => item.kind === "PARTNER_CONTRACT");
  const status = profile?.partnerContractStatus ?? "NOT_SIGNED";
  const missions = await loadProviderMissions(locale, result.dashboard.organizationId);
  const activeMissions = missions.status === "success" ? missions.dashboard.missions.filter((mission) => !["COMPLETED", "CANCELLED", "CLOSED"].includes(mission.status)).length : 0;
  const state = computeProviderQualificationProgress({
    profileExists: profile !== null,
    identity: result.dashboard.identityProgress,
    overallStatus: profile?.overallStatus ?? null,
    serviceCount: result.dashboard.services.length,
    regionCount: result.dashboard.regionCodes?.length ?? null,
    documentCount: result.dashboard.documents.length,
    capacityDeclared: false,
    questionnaire: null,
    partnerContractStatus: status,
    activeMissions,
  }).partnerContract;

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="company"
      title={copy.title}
      lead={copy.lead}
    >
      <main className="client-page provider-partner-contract">
        <section className="ws-pair">
          <article className="client-card" aria-labelledby="partner-contract-status">
            <WorkspaceHeading id="partner-contract-status" Icon={FileText} title={copy.status}>
              <em className="client-status-chip" data-tone={status === "SIGNED" || status === "ACTIVE" ? "mint" : "peach"}>
                {getProviderStatusLabel(locale, status)}
              </em>
            </WorkspaceHeading>
            <p>{effect[state]}</p>
            {state !== "signed" && state !== "pending" ? (
              <Link href={`/${locale}/contact`} className="client-cta">
                {copy.contact}
              </Link>
            ) : null}
          </article>
          <article className="client-card" aria-labelledby="partner-contract-copy">
            <WorkspaceHeading id="partner-contract-copy" Icon={ShieldCheck} tone="mint" title={copy.proofs}>
              <Link href={`/${locale}/sous-traitant/qualification${space.selectedQuery}#documents`} className="client-ghost-link">
                {copy.add}
              </Link>
            </WorkspaceHeading>
            {proofs.length === 0 ? (
              <p role="status">{state === "signed" ? copy.emptySigned : copy.empty}</p>
            ) : (
              <ul className="client-feed">
                {proofs.map((document) => (
                  <li key={document.id}>
                    <span>
                      <strong>{copy.proofs}</strong>
                      <small>
                        {getProviderStatusLabel(locale, document.status)}
                        {document.expiresOn ? ` · ${readableDate(document.expiresOn, locale)}` : ""}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      </main>
      <ProviderHowItWorks topic="partnerContract" locale={locale} />
    </ProviderAppShell>
  );
}

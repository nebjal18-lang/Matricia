import Link from "@/modules/shared/ui/intent-link";
import { FileX2 } from "lucide-react";
import { notFound,redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { loadProviderContracts } from "@/modules/provider/data/missions/contracts";
import { loadProviderAmendments } from "@/modules/provider/data/missions/amendments";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { ProviderAmendmentPanel } from "./amendment-panel";
import { ProviderContractDetail,ProviderContractsTable } from "./contract-dossier";
import { buildContractCard } from "@/modules/provider/data/missions/contract-card";
import { headline } from "@/modules/shared/lib/format/headline";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";

export async function ProviderContractsPage({ params, searchParams }: { params: Promise<{ locale: string; contractId?: string }>; searchParams: Promise<{ organizationId?: string; page?: string }> }) {
  const [p, q] = await Promise.all([params, searchParams]);
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale;
  const ar = locale === "ar";
  const path = `/${locale}/sous-traitant/contrats${p.contractId ? `/${p.contractId}` : ""}`;
  const space = await resolveProviderSpace({ locale, organizationId: q.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `${path}${q.organizationId ? `?organizationId=${encodeURIComponent(q.organizationId)}` : ""}` }));
  const shell = {
    locale,
    active: "contracts" as const,
    organizations: space.organizations,
    selectedQuery: space.selectedQuery,
    selectedOrganizationId: space.selectedOrganizationId,
    userEmail: space.userEmail,
    title: ar ? "العقود والملاحق" : "Contrats et avenants",
    lead: ar ? "ما وقعتموه مع كل عميل، وما بقي للتوقيع." : "Ce que vous avez signé avec chaque client, et ce qui reste à signer.",
    languagePath: `${path}${space.selectedQuery}`,
    actions: (
      <Link href={`/${locale}/signatures/preparation`} className="client-ghost-link">
        {ar ? "إعداد توقيعاتي" : "Préparer mes signatures"}
      </Link>
    ),
  };
  const contextState = providerContextReadState(space, q.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell {...shell}>
        <main className="client-page">
          <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`${path}${space.selectedQuery}`} reason={space.readError ?? undefined} />
        </main>
      </ProviderAppShell>
    );
  }
  const organizationId = space.selectedOrganizationId ?? undefined;
  const [result, amendments, missions] = await Promise.all([
    loadProviderContracts(organizationId, p.contractId, Number(q.page ?? 1)),
    loadProviderAmendments(organizationId, p.contractId),
    loadProviderMissions(locale, organizationId),
  ]);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED")
    redirect(connexionHref(locale, { next: `${path}${q.organizationId ? `?organizationId=${encodeURIComponent(q.organizationId)}` : ""}` }));
  const missionList = missions.status === "success" ? missions.dashboard.missions : [];
  const contract = p.contractId && result.status === "success" ? result.value.contracts[0] : undefined;
  const opened = contract ? { ...contract, subject: buildContractCard(contract, missionList, locale).subject } : undefined;
  return (
    <ProviderAppShell {...shell} {...(opened ? { record: true, title: headline(opened.subject ?? (ar ? "عقد" : "Contrat")).title, lead: ar ? "أطراف العقد ومبلغه وشروطه." : "Les parties, le montant et les conditions de ce contrat." } : {})}>
      <main className="client-page client-stack">
        {result.status === "error" ? (
          result.reason === "FORBIDDEN" ? (
            <WorkspaceEmpty Icon={FileX2} title={ar ? "هذا العقد غير متاح لكم" : "Ce contrat ne vous est pas ouvert"} detail={ar ? "لا يتبع هذا الملف المؤسسة المختارة، أو لا تسمح صلاحياتكم بفتحه." : "Il n’appartient pas à l’entreprise choisie, ou vos droits ne permettent pas de l’ouvrir."}>
              <Link href={`/${locale}/sous-traitant/contrats${space.selectedQuery}`} className="client-cta">{ar ? "العودة إلى العقود" : "Retour aux contrats"}</Link>
            </WorkspaceEmpty>
          ) : <ProviderReadState locale={locale} organizations={space.organizations} state={result.reason === "CONTEXT_REQUIRED" ? "choose-organization" : "unavailable"} retryHref={`${path}${space.selectedQuery}`} unavailableMessage={ar ? "لم يتم تأكيد غياب العقود. أعيدوا المحاولة." : "L’absence de contrats n’est pas confirmée. Réessayez."} />
        ) : (
          <>
            {opened ? <ProviderContractDetail value={result.value} contract={opened} locale={locale} missions={missionList} /> : <ProviderContractsTable value={result.value} locale={locale} missions={missionList} />}
            {!p.contractId ? <ProviderListPagination locale={locale} path={path} query={space.selectedQuery} page={result.value.page} hasMore={result.value.hasMore} /> : null}
            {amendments.status === "success" ? <ProviderAmendmentPanel d={amendments.value} locale={locale} /> : <p role="alert" className="client-access-note">{ar ? "متابعة الملاحق غير متاحة؛ لم يتم تأكيد عدم وجودها." : "Le suivi des avenants est indisponible ; leur absence n’est pas confirmée."}</p>}
          </>
        )}
      </main>
    </ProviderAppShell>
  );
}

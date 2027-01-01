import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { ClientApprovalsPanel } from "@/modules/client/screens/approbations/approval-panel";
import { getApprovalMessages } from "@/modules/client/screens/approbations/messages";
import { loadApprovalPolicyAccess, loadClientApprovalPolicies, loadClientApprovals } from "@/modules/client/screens/approbations/load";
import { ClientApprovalPoliciesPanel } from "@/modules/client/screens/approbations/policy-panel";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { clientApprovalsPath } from "@/modules/client/ui/client-legacy-routes";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import Link from "@/modules/shared/ui/intent-link";

const copy = {
  fr: { title: "Règles d’approbation", lead: "Décidez qui valide les devis, contrats et paiements de votre entreprise, et suivez les approbations en cours." },
  ar: { title: "قواعد الموافقة", lead: "حددوا من يصادق على العروض والعقود والمدفوعات في مؤسستكم، وتابعوا الموافقات الجارية." },
} as const;

export default async function OrganisationApprovalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; approvalPage?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/organisation/approbations` }));
  const page = Math.max(1, Number.parseInt(query.approvalPage ?? "1", 10) || 1);
  const [approvals, policies, policyAccess] = await Promise.all([
    loadClientApprovals(space.selectedOrganizationId, page),
    loadClientApprovalPolicies(space.selectedOrganizationId),
    loadApprovalPolicyAccess(space.selectedOrganizationId),
  ]);
  const messages = getApprovalMessages(locale);
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      languagePath={clientApprovalsPath(locale, { organizationId: space.selectedOrganizationId, approvalPage: page })}
      active="company"
      title={copy[locale].title}
      lead={copy[locale].lead}
    >
      <nav className="client-section-tabs" aria-label={locale === "fr" ? "Rubriques de Mon entreprise" : "أقسام مؤسستي"}>
        <Link href={`/${locale}/organisation${space.selectedQuery}`}>{locale === "fr" ? "Profil et personnes" : "الملف والأشخاص"}</Link>
        <Link href={clientApprovalsPath(locale, { organizationId: space.selectedOrganizationId })} aria-current="page" data-active="true">{copy[locale].title}</Link>
        <Link href={`/${locale}/organisation/rattachements${space.selectedQuery}`}>{locale === "fr" ? "Rattachements" : "الانتماءات"}</Link>
        <Link href={`/${locale}/securite/compte${space.selectedQuery}`}>{locale === "fr" ? "Sécurité" : "الأمان"}</Link>
      </nav>
      <ClientApprovalsPanel locale={locale} result={approvals} organizationId={space.selectedOrganizationId} messages={messages} />
      <ClientApprovalPoliciesPanel
        locale={locale}
        organizationId={space.selectedOrganizationId}
        userId={policyAccess?.userId ?? ""}
        canManage={policyAccess?.canManage ?? false}
        result={policyAccess ? policies : { status: "unavailable" }}
        messages={messages}
      />
    </ClientAppShell>
  );
}

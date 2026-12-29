import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { withDashboardWorkspaceHint } from "@/modules/shared/lib/auth/workspace-navigation";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { listOrganizationRoles } from "@/app/[locale]/organisation/roles/actions";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ActivateClientRoleForm } from "@/modules/provider/screens/mode-client/activate-form";
import { ProviderPurchasesBoard } from "@/modules/provider/screens/achats/purchases-board";
import { organizationDisplayName } from "@/modules/provider/data/spaces/organization-name";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { loadVolumeProcurement } from "@/modules/shared/lib/volume-procurement/repository";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

const CLIENT_ROLES = new Set(["CLIENT_OWNER", "CLIENT_ADMIN", "CLIENT_BUYER", "CLIENT_ACCOUNTING", "CLIENT_MEMBER", "CLIENT_VIEWER"]);

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Acheter des services", ar: "شراء خدمات" });
}

export default async function ProviderModeClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/mode-client` }));
  const ar = locale === "ar";
  const copy = ar
    ? { title: "شراء خدمات (وضع العميل)", lead: "يمكن لمؤسستكم أيضاً شراء خدمات على ماتريسيا بنفس الحساب ونفس الفريق.", current: "مؤسستكم", switch: "فتح وضع العميل", request: "شراء خدمات لمؤسستكم", pending: "طلب تفعيل وضع العميل قيد الدراسة.", isolated: "تبقى طلباتكم وعروضكم المهنية في فضاء مقدم الخدمات.", stay: "البقاء في فضاء مقدم الخدمات", none: "لا توجد مؤسسة نشطة لهذا الطلب.", activeRole: "دوركم الحالي", providerRole: "مقدّم خدمة", clientReady: "وضع العميل مفعّل لهذه المؤسسة.", purchases: "فتح مشترياتي", stayOrg: "تبقى المؤسسة نفسها عند التبديل." }
    : { title: "Acheter des services (Mode Client)", lead: "Votre entreprise peut aussi acheter des services sur Matricia, avec le même compte et la même équipe.", current: "Votre entreprise", switch: "Ouvrir le Mode Client", request: "Acheter des services pour votre entreprise", pending: "Votre demande d’activation du Mode Client est en cours d’examen.", isolated: "Vos demandes et devis professionnels restent dans l’espace sous-traitant.", stay: "Rester dans l’espace sous-traitant", none: "Aucune entreprise active pour cette demande.", activeRole: "Votre rôle actuel", providerRole: "Sous-traitant", clientReady: "Le Mode Client est activé pour cette entreprise.", purchases: "Ouvrir mes achats", stayOrg: "Votre entreprise reste la même quand vous changez de mode." };
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="modeClient" title={copy.title} lead={copy.lead}>
        <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`/${locale}/sous-traitant/mode-client${space.selectedQuery}`} reason={space.readError ?? undefined} />
      </ProviderAppShell>
    );
  }
  const roles = await listOrganizationRoles();
  if (roles.status === "error" && roles.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/mode-client` }));
  const organizationId = space.selectedOrganizationId;
  const current = organizationId && roles.status === "success" ? roles.organizations.find((item) => item.id === organizationId) ?? null : null;
  const hasClient = current?.currentRoles.some((role) => CLIENT_ROLES.has(role)) ?? false;
  const pending = roles.status === "success"
    ? roles.requests.find((item) => item.isOwn && item.status === "PENDING" && item.requestedRole.startsWith("CLIENT_"))
    : null;
  const providerHref = withDashboardWorkspaceHint(`/${locale}/tableau-de-bord${space.selectedQuery}`, locale, "provider");
  const clientQuery = new URLSearchParams(space.selectedQuery);
  if (organizationId) clientQuery.set("organizationId", organizationId);
  const clientHref = withDashboardWorkspaceHint(`/${locale}/tableau-de-bord?${clientQuery}`, locale, "client");
  const [subscription, volume] = hasClient && organizationId
    ? await Promise.all([loadSubscriptionDashboard(organizationId), loadVolumeProcurement(organizationId)])
    : [null, null];

  return (
    <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="modeClient" title={copy.title} lead={copy.lead}>
      <main className="client-page provider-mode-client">
        <p role="status" className="client-card"><strong>{copy.activeRole} :</strong> {copy.providerRole}{hasClient ? ` · Client` : ""} — {copy.stayOrg}</p>
        <section className="client-board client-board-compare">
          <article className="client-card">
            <header><h2>{copy.current}</h2></header>
            <p><strong>{organizationDisplayName(current?.displayName ?? space.organizationName ?? "")}</strong></p>
            <Link href={providerHref} className="client-ghost-link">{copy.stay}</Link>
          </article>
          <article className="client-card">
            <header><h2>{copy.request}</h2></header>
            {hasClient ? (
              <>
                <p role="status">{copy.clientReady}</p>
                <div className="client-offer-actions">
                  <Link href={clientHref} className="client-cta">{copy.switch}</Link>
                  <Link href="#achats" className="client-ghost-link">{copy.purchases}</Link>
                </div>
              </>
            ) : pending ? (
              <p role="status">{copy.pending}</p>
            ) : organizationId ? (
              <ActivateClientRoleForm locale={locale} organizationId={organizationId} idempotencyKey={randomUUID()} />
            ) : (
              <p role="status">{copy.none}</p>
            )}
            <p className="client-access-note">{copy.isolated}</p>
          </article>
        </section>
        {hasClient ? (
          <ProviderPurchasesBoard
            locale={locale}
            query={space.selectedQuery}
            hasClientRole
            subscription={subscription?.status === "success" ? subscription.dashboard : null}
            volume={volume?.status === "success" ? volume.dashboard : null}
          />
        ) : null}
      </main>
    </ProviderAppShell>
  );
}

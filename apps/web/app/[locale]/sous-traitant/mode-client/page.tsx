import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { withDashboardWorkspaceHint } from "@/modules/shared/lib/auth/workspace-navigation";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck,Building2,ShoppingBag } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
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

export default async function ProviderModeClientPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/mode-client` }));
  const ar = locale === "ar";
  const copy = ar
    ? {
        title: "شراء خدمات (وضع العميل)",
        lead: "يمكن لمؤسستكم أيضاً شراء خدمات على ماتريسيا بنفس الحساب ونفس الفريق.",
        current: "مؤسستكم",
        switch: "فتح وضع العميل",
        request: "شراء خدمات لمؤسستكم",
        pending: "طلب تفعيل وضع العميل قيد الدراسة.",
        isolated: "تبقى طلباتكم وعروضكم المهنية في فضاء مقدم الخدمات.",
        stay: "البقاء في فضاء مقدم الخدمات",
        none: "لا توجد مؤسسة نشطة لهذا الطلب.",
        activeRole: "دوركم الحالي",
        providerRole: "مقدّم خدمة",
        clientReady: "وضع العميل مفعّل لهذه المؤسسة.",
        purchases: "فتح مشترياتي",
        stayOrg: "تبقى المؤسسة نفسها عند التبديل.",
      }
    : {
        title: "Acheter des services (Mode Client)",
        lead: "Votre entreprise peut aussi acheter des services sur Matricia, avec le même compte et la même équipe.",
        current: "Votre entreprise",
        switch: "Ouvrir le Mode Client",
        request: "Acheter des services pour votre entreprise",
        pending: "Votre demande d’activation du Mode Client est en cours d’examen.",
        isolated: "Vos demandes et devis professionnels restent dans l’espace sous-traitant.",
        stay: "Rester dans l’espace sous-traitant",
        none: "Aucune entreprise active pour cette demande.",
        activeRole: "Votre rôle actuel",
        providerRole: "Sous-traitant",
        clientReady: "Le Mode Client est activé pour cette entreprise.",
        purchases: "Ouvrir mes achats",
        stayOrg: "Votre entreprise reste la même quand vous changez de mode.",
      };
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="modeClient"
        title={copy.title}
        lead={copy.lead}
      >
        <ProviderReadState
          locale={locale}
          organizations={space.organizations}
          state={contextState}
          retryHref={`/${locale}/sous-traitant/mode-client${space.selectedQuery}`}
          reason={space.readError ?? undefined}
        />
      </ProviderAppShell>
    );
  }
  const roles = await listOrganizationRoles();
  if (roles.status === "error" && roles.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/mode-client` }));
  const organizationId = space.selectedOrganizationId;
  const current = organizationId && roles.status === "success" ? (roles.organizations.find((item) => item.id === organizationId) ?? null) : null;
  const hasClient = current?.currentRoles.some((role) => CLIENT_ROLES.has(role)) ?? false;
  const pending = roles.status === "success" ? roles.requests.find((item) => item.isOwn && item.status === "PENDING" && item.requestedRole.startsWith("CLIENT_")) : null;
  const providerHref = withDashboardWorkspaceHint(`/${locale}/tableau-de-bord${space.selectedQuery}`, locale, "provider");
  const clientQuery = new URLSearchParams(space.selectedQuery);
  if (organizationId) clientQuery.set("organizationId", organizationId);
  const clientHref = withDashboardWorkspaceHint(`/${locale}/tableau-de-bord?${clientQuery}`, locale, "client");
  const [subscription, volume] = hasClient && organizationId ? await Promise.all([loadSubscriptionDashboard(organizationId), loadVolumeProcurement(organizationId)]) : [null, null];

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="modeClient"
      title={copy.title}
      lead={copy.lead}
    >
      <main className="client-page client-stack provider-mode-client">
        <WorkspaceFigures title={copy.title} items={[
          { id: "company", label: copy.current, value: organizationDisplayName(current?.displayName ?? space.organizationName ?? ""), note: copy.stayOrg, tone: "violet", Icon: Building2 },
          { id: "role", label: copy.activeRole, value: hasClient ? `${copy.providerRole} · Client` : copy.providerRole, tone: "peach", Icon: BadgeCheck },
          { id: "mode", label: ar ? "وضع العميل" : "Mode Client", value: hasClient ? (ar ? "مفعّل" : "Activé") : pending ? (ar ? "قيد الدراسة" : "En cours d’examen") : (ar ? "غير مفعّل" : "Pas encore activé"), tone: hasClient ? "mint" : "coral", Icon: ShoppingBag },
        ]} />
        <section className="client-card" aria-labelledby="mode-client-title">
          <WorkspaceHeading id="mode-client-title" Icon={ShoppingBag} title={hasClient ? copy.clientReady : copy.request} detail={copy.isolated}>
            {hasClient ? <><Link href={clientHref} className="client-cta">{copy.switch}</Link><Link href="#achats" className="client-ghost-link">{copy.purchases}</Link></> : null}
          </WorkspaceHeading>
          {hasClient ? null : (
            <ol className="ws-steps">
              <li><strong>{ar ? "اطلبوا التفعيل" : "Demandez l’activation"}</strong><small>{ar ? "بنفس الحساب، دون تسجيل جديد." : "Avec le même compte, sans nouvelle inscription."}</small></li>
              <li><strong>{ar ? "ماتريسيا تؤكد" : "Matricia confirme"}</strong><small>{ar ? "تصلكم إشعار بالقرار." : "Vous recevez la réponse par notification."}</small></li>
              <li><strong>{ar ? "انتقلوا بين الفضاءين" : "Passez d’un espace à l’autre"}</strong><small>{ar ? "من القائمة أعلى الصفحة، متى شئتم." : "Depuis le menu en haut de page, quand vous voulez."}</small></li>
            </ol>
          )}
          {hasClient ? null : pending ? <p role="status" className="client-access-note">{copy.pending}</p> : organizationId ? <ActivateClientRoleForm locale={locale} organizationId={organizationId} idempotencyKey={randomUUID()} /> : <p role="status">{copy.none}</p>}
          <div className="ws-actions"><Link href={providerHref} className="client-ghost-link">{copy.stay}</Link></div>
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

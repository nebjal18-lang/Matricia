import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { Building2,Hourglass,KeyRound,Users } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { OrganizationTabs } from "@/modules/client/screens/spaces/organization-tabs";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { listOrganizationRoles } from "./actions";
import { getRoleMessages } from "./messages";
import { RoleDecisionForm } from "./role-decision-form";
import { RoleRequestForm } from "./role-request-form";

function dateLabel(value: string, locale: Locale): string {
  return casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function OrganizationRolesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const result = await listOrganizationRoles();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect("/" + locale + "/connexion");
  const messages = getRoleMessages(locale);
  const c = spaceCopy(locale);
  const queryString = query.organizationId ? `?organizationId=${query.organizationId}` : "";

  if (result.status === "error") {
    return (
      <ConnectedAppShell
        locale={locale}
        {...(query.organizationId !== undefined && { organizationId: query.organizationId })}
        title={messages.title}
        lead={messages.description}
        kicker={messages.eyebrow}
        clientActive="company"
        providerActive="company"
        franchiseActive="governance"
      >
        <main className="client-page client-stack" data-client-layout="roles">
          <OrganizationTabs locale={locale} query={queryString} active="people" />
          <Alert variant="destructive">
            <AlertTitle>{messages.loadErrorTitle}</AlertTitle>
            <AlertDescription>
              <p>{messages.loadError}</p>
              <Link href={"/" + locale + "/organisation/roles" + queryString} className="client-ghost-link">
                {messages.retry}
              </Link>
            </AlertDescription>
          </Alert>
        </main>
      </ConnectedAppShell>
    );
  }

  const waiting = result.requests.filter((request) => request.status === "PENDING").length;
  return (
    <ConnectedAppShell
      locale={locale}
      {...(query.organizationId !== undefined && { organizationId: query.organizationId })}
      title={messages.title}
      lead={messages.description}
      kicker={messages.eyebrow}
      clientActive="company"
      providerActive="company"
      franchiseActive="governance"
    >
      <main className="client-page client-stack" data-client-layout="roles">
        <OrganizationTabs locale={locale} query={queryString} active="people" />
        <WorkspaceFigures title={messages.membershipsTitle} items={[
          { id: "people", label: messages.membershipsTitle, value: <bdi>{result.memberships.length}</bdi>, tone: "violet", Icon: Users },
          { id: "pending", label: messages.requestsTitle, value: <bdi>{waiting}</bdi>, note: locale === "ar" ? "في الانتظار" : "en attente", tone: waiting ? "coral" : "mint", Icon: Hourglass },
          { id: "orgs", label: locale === "ar" ? "مؤسساتي" : "Mes entreprises", value: <bdi>{result.organizations.length}</bdi>, tone: "peach", Icon: Building2 },
        ]} />
        <section className="client-card" id="roles" aria-labelledby="people-title">
          <WorkspaceHeading id="people-title" Icon={Users} title={messages.membershipsTitle} detail={result.memberships.length ? c.accessNote : messages.membershipsEmpty}>
            <Link href={`/${locale}/invitations${queryString}`} className="client-cta">{locale === "ar" ? "دعوة شخص" : "Inviter une personne"}</Link>
          </WorkspaceHeading>
          {result.memberships.length ? (
            <PagedList locale={locale} label={messages.membershipsTitle} className="client-feed" items={result.memberships.map((membership) => (
              <li key={membership.id}>
                <span>
                  <strong>{membership.isCurrentUser ? messages.you : messages.anotherMember} · {membership.organizationName ?? messages.unknownOrganization}</strong>
                  <small>{membership.roles.length ? membership.roles.map((role) => messages.roles[role]).join(" · ") : messages.noRole}</small>
                </span>
                <span className="client-status-chip" data-tone={membership.status === "ACTIVE" ? "mint" : "peach"}>{messages.membershipStatuses[membership.status]}</span>
              </li>
            ))} />
          ) : null}
        </section>
        <section className="client-card" aria-labelledby="requests-title">
          <WorkspaceHeading id="requests-title" Icon={Hourglass} tone="coral" title={messages.requestsTitle} {...(result.requests.length ? {} : { detail: messages.requestsEmpty })} />
          {result.requests.length ? (
            <PagedList locale={locale} label={messages.requestsTitle} className="ws-cards" items={result.requests.map((request) => (
              <li key={request.id}>
                <div className="ws-cards__head">
                  <h3>{messages.roles[request.requestedRole]}</h3>
                  <span className="client-status-chip" data-tone={request.status === "APPROVED" ? "mint" : request.status === "PENDING" ? "peach" : "coral"}>{messages.requestStatuses[request.status]}</span>
                </div>
                <dl className="ws-lines">
                  <div><dt>{messages.organization}</dt><dd>{request.organizationName ?? messages.unknownOrganization}</dd></div>
                  <div><dt>{request.isOwn ? messages.ownRequest : messages.memberRequest}</dt><dd><time dateTime={request.createdAt}>{dateLabel(request.createdAt, locale)}</time></dd></div>
                  {request.decidedAt ? <div><dt>{messages.decided}</dt><dd><time dateTime={request.decidedAt}>{dateLabel(request.decidedAt, locale)}</time></dd></div> : null}
                </dl>
                {request.requiresCentralApproval ? <p>{messages.centralRequired}</p> : null}
                {request.canDecide ? <div className="ws-pair"><RoleDecisionForm requestId={request.id} locale={locale} decision="APPROVE" messages={messages} /><RoleDecisionForm requestId={request.id} locale={locale} decision="REJECT" messages={messages} /></div> : null}
              </li>
            ))} />
          ) : null}
        </section>
        <WorkspaceDisclosure id="invitations" Icon={KeyRound} tone="peach" title={messages.requestTitle} detail={messages.requestDescription}>
          <RoleRequestForm locale={locale} organizations={result.organizations} idempotencyKey={randomUUID()} messages={messages} />
        </WorkspaceDisclosure>
      </main>
    </ConnectedAppShell>
  );
}

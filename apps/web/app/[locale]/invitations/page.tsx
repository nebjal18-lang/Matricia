import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { MailCheck,MailOpen,UserPlus } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { buttonVariants } from "@/modules/shared/ui/button";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { cn } from "@/modules/shared/lib/utils";
import { listInvitations,type SafeInvitation } from "./actions";
import { InvitationDecisionForm } from "./invitation-decision-form";
import { InviteForm } from "./invite-form";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { getInvitationMessages,type InvitationMessages } from "./messages";

function dateLabel(value: string, locale: Locale): string {
  const date = new Date(value);
  return casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function InvitationCard({ invitation, locale, messages }: { invitation: SafeInvitation; locale: Locale; messages: InvitationMessages }) {
  const canDecide = invitation.direction === "RECEIVED" && invitation.status === "PENDING";
  const tone = { PENDING: "sky", ACCEPTED: "mint", DECLINED: "coral", REVOKED: "coral", EXPIRED: "peach" } as const;
  return (
    <li>
      <div className="ws-cards__head">
        <h3>{invitation.organizationName ?? messages.unknownOrganization}</h3>
        <span className="client-status-chip" data-tone={tone[invitation.status]}>{messages.statuses[invitation.status]}</span>
      </div>
      <dl className="ws-lines">
        <div><dt>{messages.rolesLabel}</dt><dd>{invitation.roles.length ? invitation.roles.map((role) => messages.roles[role]).join(" · ") : messages.noRoles}</dd></div>
        <div><dt>{messages.createdAt}</dt><dd><time dateTime={invitation.createdAt}>{dateLabel(invitation.createdAt, locale)}</time></dd></div>
        <div><dt>{messages.expiresAt}</dt><dd><time dateTime={invitation.expiresAt}>{dateLabel(invitation.expiresAt, locale)}</time></dd></div>
      </dl>
      {canDecide ? (
        <div className="ws-pair">
          <InvitationDecisionForm invitationId={invitation.id} locale={locale} mode="accept" messages={messages} />
          <InvitationDecisionForm invitationId={invitation.id} locale={locale} mode="decline" messages={messages} />
        </div>
      ) : null}
    </li>
  );
}

export default async function InvitationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const result = await listInvitations();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/invitations` }));
  const messages = getInvitationMessages(locale);

  if (result.status === "error") {
    return (
      <main className="min-h-dvh bg-muted/40 px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <Alert variant="destructive">
            <AlertTitle>{messages.loadErrorTitle}</AlertTitle>
            <AlertDescription>
              <p>{messages.loadErrorDescription}</p>
              <Link href={`/${locale}/invitations`} className={cn(buttonVariants({ variant: "outline" }), "mt-2 min-h-11")}>
                {messages.retry}
              </Link>
            </AlertDescription>
          </Alert>
        </div>
      </main>
    );
  }

  const received = result.invitations.filter((invitation) => invitation.direction === "RECEIVED");
  const managed = result.invitations.filter((invitation) => invitation.direction === "MANAGED");
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={`/${locale}/invitations`}
      title={messages.title}
      lead={messages.description}
      kicker={messages.eyebrow}
      clientActive="company"
      providerActive="company"
      franchiseActive="governance"
    >
      <div className="client-stack">
        {received.length ? (
          <section className="client-card" aria-labelledby="received-invitations-title">
            <WorkspaceHeading id="received-invitations-title" Icon={MailOpen} tone="coral" title={messages.receivedTitle} />
            <ul className="ws-cards">{received.map((invitation) => <InvitationCard key={invitation.id} invitation={invitation} locale={locale} messages={messages} />)}</ul>
          </section>
        ) : null}
        <section className="client-card" aria-labelledby="create-invitation-title">
          <WorkspaceHeading id="create-invitation-title" Icon={UserPlus} title={messages.createTitle} detail={messages.createDescription} />
          <InviteForm locale={locale} organizations={result.organizations} messages={messages} idempotencyKey={randomUUID()} />
        </section>

        {managed.length ? (
          <section className="client-card" aria-labelledby="managed-invitations-title">
            <WorkspaceHeading id="managed-invitations-title" Icon={MailCheck} tone="peach" title={messages.managedTitle} />
            <ul className="ws-cards">{managed.map((invitation) => <InvitationCard key={invitation.id} invitation={invitation} locale={locale} messages={messages} />)}</ul>
          </section>
        ) : <WorkspaceEmpty Icon={MailCheck} title={messages.managedEmpty} />}
      </div>
    </ConnectedAppShell>
  );
}

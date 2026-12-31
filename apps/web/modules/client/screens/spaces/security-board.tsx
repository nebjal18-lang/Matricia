import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { KeyRound,Laptop,ShieldCheck,UserPlus } from "lucide-react";
import type { AccountSecurityResult } from "@/app/[locale]/securite/compte/actions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { OrganizationTabs } from "./organization-tabs";
import { spaceCopy } from "@/modules/client/data/spaces/copy";

export type SecuritySessionRow = { id: string; label: string; detail: string; lastSeen: string; isCurrent: boolean };

/** Second factor, password and open sessions of the signed-in person. */
export function SecurityBoard({ locale, query, organizationName, security, sessions, children }: {
  locale: Locale;
  query: string;
  organizationName?: string | null;
  security: Extract<AccountSecurityResult, { status: "success" }>;
  sessions: SecuritySessionRow[];
  children?: ReactNode;
}) {
  const c = spaceCopy(locale), ar = locale === "ar";
  const verified = security.factors.find((factor) => factor.status === "verified");
  return (
    <main className="client-page client-stack" data-client-layout="security">
      <OrganizationTabs locale={locale} query={query} active="security" />
      <WorkspaceFigures title={c.accountSec} items={[
        { id: "mfa", label: c.mfaOn, value: verified ? (ar ? "مفعّلة" : "Active") : security.mfaRequired ? (ar ? "للتفعيل" : "À activer") : (ar ? "غير مفعّلة" : "Non activée"), ...(verified ? { note: verified.friendlyName } : { note: c.mfaOnLead }), tone: verified ? "mint" : "coral", Icon: ShieldCheck, href: "#mfa" },
        { id: "password", label: ar ? "كلمة المرور" : "Mot de passe", value: security.passwordAllowed ? (ar ? "اختيارية" : "Facultatif") : (ar ? "غير مستعملة" : "Non utilisé"), tone: "peach", Icon: KeyRound },
        { id: "sessions", label: c.activeSessions, value: <bdi>{sessions.length}</bdi>, tone: "violet", Icon: Laptop, href: `/${locale}/securite/sessions${query}` },
      ]} />
      <div id="mfa">{children}</div>
      <section className="client-card" aria-labelledby="security-sessions-title">
        <WorkspaceHeading id="security-sessions-title" Icon={Laptop} title={c.activeSessions} detail={sessions.length ? (ar ? "إن لم تعرفوا جهازا، اقطعوا اتصاله." : "Si vous ne reconnaissez pas un appareil, déconnectez-le.") : ar ? "لا جلسات ظاهرة." : "Aucune session visible."}>
          <Link href={`/${locale}/securite/sessions${query}`} className="client-ghost-link">{ar ? "إدارة الجلسات" : "Gérer mes sessions"}</Link>
        </WorkspaceHeading>
        {sessions.length ? (
          <ul className="client-feed">
            {sessions.slice(0, 4).map((session) => (
              <li key={session.id}><span><strong>{session.label}</strong><small>{session.lastSeen}</small></span>{session.isCurrent ? <span className="client-status-chip" data-tone="mint">{c.currentSession}</span> : null}</li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className="client-card" id="invitation" aria-labelledby="security-people-title">
        <WorkspaceHeading id="security-people-title" Icon={UserPlus} tone="peach" title={c.people} detail={organizationName ? `${organizationName} · ${c.inviteNote}` : c.inviteNote}>
          <Link href={`/${locale}/organisation/roles${query}`} className="client-ghost-link">{c.seeAllMembers}</Link>
          <Link href={`/${locale}/invitations${query}`} className="client-ghost-link">{c.inviteMember}</Link>
        </WorkspaceHeading>
      </section>
    </main>
  );
}

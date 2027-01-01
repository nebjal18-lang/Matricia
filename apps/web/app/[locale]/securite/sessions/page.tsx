import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "@/modules/shared/ui/intent-link";
import { MonitorSmartphone,ShieldCheck } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { safeReturnPath } from "@/modules/shared/lib/auth/return-path";
import { getDictionary } from "@/modules/shared/lib/i18n/dictionaries";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { listMySessions,type SafeSession } from "./actions";
import { RevokeSessionForm } from "./revoke-session-form";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { spaceCopy } from "@/modules/client/data/spaces/copy";

function dateLabel(value: string | null, locale: Locale, unavailable: string) {
  if (!value) return unavailable;
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value) ? `${value}Z` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return unavailable;
  return casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", {
    dateStyle: "medium",
    timeStyle: "short" }).format(date);
}

function readableUserAgent(userAgent: string | null, unavailable: string): string {
  if (!userAgent) return unavailable;
  const browser = /Edg\//.test(userAgent) ? "Microsoft Edge" : /OPR\//.test(userAgent) ? "Opera" : /Firefox\//.test(userAgent) ? "Firefox" : /Chrome\//.test(userAgent) ? "Chrome" : /Safari\//.test(userAgent) ? "Safari" : null;
  const system = /Windows/.test(userAgent) ? "Windows" : /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iOS" : /Mac OS X/.test(userAgent) ? "macOS" : /Linux/.test(userAgent) ? "Linux" : null;
  return browser || system ? [browser, system].filter(Boolean).join(" · ") : unavailable;
}

function deviceLabel(session: SafeSession, labels: { unknownDevice: string; mobileDevice: string; desktopDevice: string }) {
  if (!session.userAgent) return labels.unknownDevice;
  return /Mobile|Android|iPhone|iPad/i.test(session.userAgent) ? labels.mobileDevice : labels.desktopDevice;
}

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Sessions connectées", ar: "الجلسات المتصلة" });
}

export default async function SessionsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; next?: string; workspace?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  if (!isLocale(locale)) notFound();
  const nextPath = safeReturnPath(query.next, locale);
  const contextQuery = new URLSearchParams();
  if (query.organizationId) contextQuery.set("organizationId", query.organizationId);
  if (nextPath) contextQuery.set("next", nextPath);
  if (query.workspace) contextQuery.set("workspace", query.workspace);
  const suffix = contextQuery.size ? `?${contextQuery}` : "";
  const selfPath = `/${locale}/securite/sessions${suffix}`;
  const result = await listMySessions();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  const messages = getDictionary(locale).sessions;
  const c = spaceCopy(locale);
  const adminWorkspace = query.workspace === "administration";
  const others = result.status === "success" ? result.sessions.filter((session) => !session.isCurrent).length : 0;

  return (
    <ConnectedAppShell
      locale={locale}
      {...(query.organizationId !== undefined && { organizationId: query.organizationId })}
      allowContextFailure
      currentPath={selfPath}
      {...(nextPath !== undefined && { nextPath })}
      {...(query.workspace !== undefined && { workspace: query.workspace })}
      title={c.sessions}
      lead={messages.description}
      clientActive="company"
      providerActive="company"
      franchiseActive="governance"
    >
      <main className="client-page">
        {adminWorkspace ? (
          <nav className="client-tabs" aria-label={locale === "ar" ? "أمن الإدارة" : "Sécurité administration"}>
            <Link href={`/${locale}/administration/configuration${query.organizationId ? `?organizationId=${query.organizationId}` : ""}`}>{locale === "ar" ? "الإعداد" : "Configuration"}</Link>
            <Link href={`/${locale}/administration/anti-abus${query.organizationId ? `?organizationId=${query.organizationId}` : ""}`}>{locale === "ar" ? "مكافحة الإساءة" : "Anti-abus"}</Link>
            <a href="#sessions" aria-current="page">{c.sessions}</a>
            <Link href={`/${locale}/administration/operations${query.organizationId ? `?organizationId=${query.organizationId}` : ""}`}>{locale === "ar" ? "العمليات" : "Opérations"}</Link>
          </nav>
        ) : (
        <nav className="client-tabs" aria-label={c.orgTitle}>
          <Link href={`/${locale}/organisation${query.organizationId ? `?organizationId=${query.organizationId}` : ""}`}>{c.orgTitle}</Link>
          <Link href={`/${locale}/securite/compte${suffix}`}>{c.security}</Link>
          <a href="#sessions" aria-current="page">{c.sessions}</a>
          <Link href={`/${locale}/organisation/roles${query.organizationId ? `?organizationId=${query.organizationId}` : ""}`}>{c.people}</Link>
        </nav>
        )}
        {result.status === "error" ? (
          <WorkspaceFailure locale={locale} reason={result.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "QUERY_FAILED"} returnPath={selfPath} />
        ) : result.sessions.length === 0 ? (
          <WorkspaceEmpty Icon={MonitorSmartphone} title={messages.emptyTitle} detail={messages.emptyDescription} />
        ) : (
          <>
            <WorkspaceFigures title={messages.listTitle} items={[
              { id: "open", label: locale === "ar" ? "أجهزة متصلة" : "Appareils connectés", value: result.sessions.length, tone: "violet", Icon: MonitorSmartphone },
              { id: "others", label: locale === "ar" ? "أجهزة أخرى غير هذا الجهاز" : "Autres que celui-ci", value: others, note: others === 0 ? (locale === "ar" ? "لا شيء للتحقق منه" : "Rien à vérifier") : (locale === "ar" ? "تحققوا أنها تخصكم" : "Vérifiez qu’ils sont à vous"), tone: others === 0 ? "mint" : "peach", Icon: ShieldCheck },
            ]} />
            <section id="sessions" aria-labelledby="session-list-title" className="client-card">
              <WorkspaceHeading id="session-list-title" Icon={MonitorSmartphone} title={messages.listTitle} detail={locale === "ar" ? "إن لم تتعرفوا على جهاز، أغلقوا جلسته ثم غيروا كلمة المرور." : "Un appareil inconnu ? Fermez sa session, puis changez votre mot de passe."} />
              <ul className="ws-cards">
                {result.sessions.map((session) => (
                  <li key={session.id}>
                    <div className="ws-cards__head">
                      <h3>{readableUserAgent(session.userAgent, deviceLabel(session, messages))}</h3>
                      {session.isCurrent ? <span className="client-status-chip" data-tone="mint">{messages.current}</span> : null}
                    </div>
                    <dl className="ws-lines">
                      <div><dt>{messages.lastActive}</dt><dd>{dateLabel(session.lastSeenAt, locale, messages.dateUnavailable)}</dd></div>
                      <div><dt>{messages.created}</dt><dd>{dateLabel(session.createdAt, locale, messages.dateUnavailable)}</dd></div>
                      <div><dt>{messages.expires}</dt><dd>{session.expiresAt ? dateLabel(session.expiresAt, locale, messages.dateUnavailable) : messages.noExpiry}</dd></div>
                    </dl>
                    {session.isCurrent
                      ? <p className="client-access-note">{messages.currentProtection}</p>
                      : <RevokeSessionForm sessionId={session.id} locale={locale} messages={messages.revokeForm} />}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </ConnectedAppShell>
  );
}

"use client";

import { BookOpen } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { libraryName } from "@/modules/shared/lib/i18n/library-names";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { useActionState,useId } from "react";
import { presentCatalogEntityLabel } from "@/modules/shared/lib/catalogue-builder/model";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { PublicationDashboard } from "@/modules/shared/lib/catalogue-publications/model";
import { rollbackReleaseAction,type RollbackActionState } from "./actions";
import { getPublicationMessages,type PublicationMessages } from "./messages";

const initialState: RollbackActionState = { status: "idle" };

export function PublicationPanel({
  locale,
  dashboard,
  commandIds,
}: {
  locale: Locale;
  dashboard: PublicationDashboard;
  commandIds: Record<string, { idempotencyKey: string; correlationId: string }>;
}) {
  const messages = getPublicationMessages(locale);
  return (
    <div className="client-stack">
      {dashboard.historyTruncated ? (
        <p role="status" className="client-access-note">
          {messages.truncated}
        </p>
      ) : null}
      {dashboard.libraries.length === 0 ? (
        <p>{messages.noLibraries}</p>
      ) : (
        <PagedList
          as="div"
          className="grid gap-4"
          pageSize={5}
          locale={locale}
          label={locale === "ar" ? "المكتبات" : "Bibliothèques"}
          items={dashboard.libraries.map((library) => (
            <LibraryReleaseCard key={library.id} locale={locale} library={library} canRollback={dashboard.canRollback} aal={dashboard.aal} messages={messages} commandIds={commandIds} />
          ))}
        />
      )}
    </div>
  );
}

function LibraryReleaseCard({
  locale,
  library,
  canRollback,
  aal,
  messages,
  commandIds,
}: {
  locale: Locale;
  library: PublicationDashboard["libraries"][number];
  canRollback: boolean;
  aal: "aal1" | "aal2";
  messages: PublicationMessages;
  commandIds: Record<string, { idempotencyKey: string; correlationId: string }>;
}) {
  const [state, action, pending] = useActionState(rollbackReleaseAction, initialState);
  const prefix = useId();
  const eligible = library.releases.filter((release) => (release.status === "PUBLISHED" || release.status === "RETIRED") && release.id !== library.currentReleaseId);
  const identity = commandIds[library.id];
  const currentRelease = library.releases.find((release) => release.id === library.currentReleaseId);

  return (
    <article className="client-card">
      <WorkspaceHeading id={`${prefix}-title`} Icon={BookOpen} title={libraryName(library.code, locale) === library.code ? presentCatalogEntityLabel(locale, library) : libraryName(library.code, locale)} detail={currentRelease ? messages.currentSince(formatDateCasablanca(currentRelease.effectiveFrom, locale)) : messages.noCurrent}>
        <span className="client-status-chip" data-tone={currentRelease ? "mint" : "peach"}>
          {currentRelease ? messages.online : messages.offline}
        </span>
      </WorkspaceHeading>
      {library.releases.length === 0 ? (
        <p>{messages.noReleases}</p>
      ) : (
        <ul className="ws-cards" aria-label={messages.history}>
          {library.releases.map((release) => (
            <li key={release.id}>
              <div className="ws-cards__head">
                <h3>{messages.versionOf(formatDateCasablanca(release.effectiveFrom, locale))}</h3>
                <span className="client-status-chip" data-tone={release.id === library.currentReleaseId ? "mint" : release.status === "FAILED" || release.status === "DEAD_LETTER" ? "coral" : "sky"}>
                  {release.id === library.currentReleaseId ? messages.current : messages.statuses[release.status]}
                </span>
              </div>
              <dl className="ws-lines">
                <div>
                  <dt>{messages.approval}</dt>
                  <dd>{release.requiresCentralApproval ? messages.yes : messages.no}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
      {canRollback && identity && eligible.length ? (
        <details className="ws-panel">
          <summary>{messages.rollbackTitle}</summary>
          <p>{messages.rollbackDescription}</p>
          <form action={action} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="libraryId" value={library.id} />
            <input type="hidden" name="expectedLibraryRowVersion" value={library.rowVersion} />
            <input type="hidden" name="idempotencyKey" value={identity.idempotencyKey} />
            <input type="hidden" name="correlationId" value={identity.correlationId} />
            <input type="hidden" name="releaseKey" value={`RETOUR_${library.code.toUpperCase().replace(/[^A-Z0-9]/gu, "_")}_${identity.idempotencyKey.slice(0, 8).toUpperCase()}`} />
            <WorkspaceField wide id={`${prefix}-target`} label={messages.target}>
              <select id={`${prefix}-target`} name="targetReleaseId" required defaultValue="">
                <option value="" disabled>
                  {messages.choose}
                </option>
                {eligible.map((release) => (
                  <option key={release.id} value={release.id}>
                    {messages.versionOf(formatDateCasablanca(release.effectiveFrom, locale))} · {messages.statuses[release.status]}
                  </option>
                ))}
              </select>
            </WorkspaceField>
            <label className="ws-check ws-form__wide">
              <input type="checkbox" name="confirmed" value="yes" required /> <span>{messages.confirm}</span>
            </label>
            <div className="ws-form__foot">
              <button type="submit" disabled={pending} className="admin-primary-cta">
                {pending ? messages.rollingBack : messages.rollback}
              </button>
              <ActionState state={state} messages={messages} />
            </div>
          </form>
        </details>
      ) : aal !== "aal2" ? (
        <p role="status" className="client-access-note">
          {messages.aal2}
        </p>
      ) : null}
    </article>
  );
}

function ActionState({ state, messages }: { state: RollbackActionState; messages: PublicationMessages }) {
  if (state.status === "idle") return null;
  if (state.status === "success")
    return (
      <p role="status">{messages.success}</p>
    );
  return (
    <p role="alert">
      {messages.errors[state.reason]}
    </p>
  );
}

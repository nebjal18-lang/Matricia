import { catalogStatusTone } from "@/modules/franchise/data/library/workspace-model";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { FranchiseReviewDiff } from "./review-diff";
import { CatalogServerPagination } from "./server-pagination";
import Link from "@/modules/shared/ui/intent-link";
import { CheckCircle2,ClipboardList,MessageSquare } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { catalogStatusLabel,type FranchiseCatalogRow,type FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { FranchisePublishReleaseForm } from "./catalog-commands";
import { kindLabel } from "./library-boards";

export const FRANCHISE_VALIDATION_BUCKETS: Record<string, string[] | null> = {
  brouillons: ["DRAFT"],
  "en-cours": ["IN_REVIEW", "FRANCHISE_REVIEW", "CENTRAL_REVIEW", "LOCAL_TEST"],
  corrections: ["REJECTED", "CHANGES_REQUESTED"],
  approuves: ["APPROVED"],
  publications: ["PUBLISHED"],
  historique: null,
};

function bucketLabel(key: string, locale: Locale) {
  const c = libraryCopy(locale);
  if (key === "brouillons") return c.bucketDrafts;
  if (key === "en-cours") return c.bucketReview;
  if (key === "corrections") return c.bucketCorrections;
  if (key === "approuves") return c.bucketApproved;
  if (key === "publications") return c.bucketPublished;
  return c.bucketHistory;
}

function filterRows(rows: FranchiseCatalogRow[], bucket: string | null) {
  const allowed = bucket ? FRANCHISE_VALIDATION_BUCKETS[bucket] : undefined;
  if (!bucket || allowed === undefined) return rows;
  if (allowed === null) return rows;
  return rows.filter((item) => allowed.includes(item.status) || (bucket === "corrections" && item.reviewEvents?.[0]?.status === "REJECTED"));
}

/** A returned element goes back to draft: it is « à corriger », not « jamais envoyé ». */
function isReturned(item: FranchiseCatalogRow) {
  return ["REJECTED", "CHANGES_REQUESTED"].includes(item.status) || item.reviewEvents?.[0]?.status === "REJECTED";
}

function reviewStatus(item: FranchiseCatalogRow, locale: Locale) {
  if (isReturned(item)) return locale === "ar" ? "للتصحيح" : "À corriger";
  if (item.status === "DRAFT") return libraryCopy(locale).notSubmitted;
  return catalogStatusLabel(item.status, locale);
}

export function FranchiseValidationsWorkbench({
  locale,
  query,
  workspace,
  bucket = null,
  commandIdentity,
  organizationId = null,
  filters,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  bucket?: string | null;
  commandIdentity?: { idempotencyKey: string; correlationId: string };
  organizationId?: string | null;
  filters?: { q?: string; type?: string; category?: string; selected?: string; page?: string };
}) {
  const c = libraryCopy(locale);
  const all = [...workspace.services, ...workspace.questionnaires, ...workspace.rules];
  const activeBucket = bucket && bucket in FRANCHISE_VALIDATION_BUCKETS ? bucket : "brouillons";
  const needle = (filters?.q ?? "").trim().toLocaleLowerCase();
  const rows = (workspace.serverPage ? all : filterRows(all, activeBucket)).filter(
    (item) =>
      (!filters?.type || filters.type === "all" || item.kind === filters.type) &&
      (!filters?.category ||
        filters.category === "all" ||
        item.category === filters.category ||
        workspace.categories.some((category) => category.id === filters.category && category.children.some((child) => child.id === item.subcategoryId))) &&
      (!needle || `${item.title} ${item.code} ${item.reviewEvents?.[0]?.comment ?? ""}`.toLocaleLowerCase().includes(needle)),
  );
  const selected = rows.find((item) => item.id === filters?.selected) ?? rows[0] ?? null;
  const selectionHref = (id: string) => {
    const params = new URLSearchParams(query.replace(/^\?/, ""));
    for (const [key, value] of Object.entries(filters ?? {})) if (value) params.set(key, value);
    params.set("selected", id);
    return `/${locale}/franchise/validations/${activeBucket}?${params}`;
  };
  const date = (value: string | null | undefined) => (value ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(value)) : "—");
  const ar = locale === "ar";
  const filtered = Boolean(needle) || (filters?.type ?? "all") !== "all" || (filters?.category ?? "all") !== "all";
  const toFix = selected ? isReturned(selected) : false;
  const bucketKeys = Object.keys(FRANCHISE_VALIDATION_BUCKETS);
  const bucketCounts = workspace.serverPage?.bucketCounts;
  const bucketCount = (key: string) => {
    if (!bucketCounts) return key === "historique" ? all.length : filterRows(all, key).length;
    // Returned elements keep the « brouillon » status: the status counters alone would announce 0.
    if (key === "corrections") return activeBucket === key && !filtered ? rows.length : workspace.counts.returns;
    if (key === "historique") return Object.values(bucketCounts).reduce((sum, value) => sum + value, 0);
    return (FRANCHISE_VALIDATION_BUCKETS[key] ?? []).reduce((sum, status) => sum + (bucketCounts[status] ?? 0), 0);
  };
  const paginationQuery = new URLSearchParams(query.replace(/^\?/, ""));
  for (const [key, value] of Object.entries(filters ?? {})) if (value && key !== "page") paginationQuery.set(key, value);
  return (
    <main className="client-page">
      <nav className="client-tabs" aria-label={c.validationsTitle}>
        {bucketKeys.map((key) => (
          <Link key={key} href={`/${locale}/franchise/validations/${key}${query}`} aria-current={activeBucket === key ? "page" : undefined}>
            {bucketLabel(key, locale)} <bdi dir="ltr">({bucketCount(key)})</bdi>
          </Link>
        ))}
      </nav>
      <section className="ws-split" data-side={selected ? "end" : undefined} data-single={selected ? undefined : "true"}>
        <article className="client-card" aria-labelledby="validation-queue">
          <WorkspaceHeading id="validation-queue" Icon={ClipboardList} title={bucketLabel(activeBucket, locale)} detail={ar ? "اختاروا عنصراً لقراءة رد Matricia." : "Choisissez un élément pour lire le retour de Matricia."} />
          {rows.length > 5 || filtered ? (
            <form className="ws-search" action={`/${locale}/franchise/validations/${activeBucket}`} method="get" role="search">
              <input type="hidden" name="organizationId" value={workspace.mandate.operatorOrganizationId ?? ""} />
              <input type="hidden" name="franchiseId" value={workspace.mandate.franchiseId} />
              <input type="search" name="q" defaultValue={filters?.q} placeholder={c.search} aria-label={c.search} />
              <select name="type" defaultValue={filters?.type ?? "all"} aria-label={c.kind}>
                <option value="all">{c.queueAllTypes}</option>
                {["SERVICE", "QUESTIONNAIRE", "RULE"].map((kind) => (
                  <option key={kind} value={kind}>
                    {kind === "SERVICE" ? c.servicesTitle : kind === "QUESTIONNAIRE" ? c.questionnairesTitle : c.rulesTitle}
                  </option>
                ))}
              </select>
              <select name="category" defaultValue={filters?.category ?? "all"} aria-label={c.category}>
                <option value="all">{ar ? "كل الفئات" : "Toutes les catégories"}</option>
                {(workspace.categories ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
              <button type="submit" className="client-ghost-link">
                {c.searchAction}
              </button>
            </form>
          ) : null}
          {commandIdentity && (activeBucket === "approuves" || activeBucket === "publications") ? (
            <div id="publish" className="client-stack">
              <h3>{c.publishSnapshot}</h3>
              <FranchisePublishReleaseForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} />
            </div>
          ) : null}
          {rows.length === 0 ? (
            <WorkspaceEmpty Icon={CheckCircle2} title={filtered ? (ar ? "لا توجد نتيجة" : "Aucun résultat") : c.emptyQueue} detail={ar ? "عناصر مكتبتكم الأخرى في الألسنة أعلاه." : "Les autres éléments sont dans les onglets ci-dessus."}>
              <Link href={`/${locale}/franchise/services${query}`} className="client-ghost-link">
                {c.emptyQueueAction}
              </Link>
            </WorkspaceEmpty>
          ) : (
            <PagedTable
              locale={locale}
              label={c.queueItems}
              head={
                <thead>
                  <tr>
                    <th>{c.element}</th>
                    <th>{c.reviewStatus}</th>
                    <th>{c.modifiedOn}</th>
                    <th>
                      <span className="sr-only">{c.next}</span>
                    </th>
                  </tr>
                </thead>
              }
              rows={rows.map((item) => (
                <tr key={`${item.kind}-${item.id}`} data-selected={item.id === selected?.id ? "true" : undefined}>
                  <td>
                    <Link href={selectionHref(item.id)}>
                      <strong>{item.title}</strong>
                    </Link>
                    <small className="ws-cell-note">{[kindLabel(item.kind, locale), item.subcategory ?? item.category].filter(Boolean).join(" · ")}</small>
                  </td>
                  <td>
                    <em className="client-status-chip" data-tone={catalogStatusTone(item.status)}>
                      {reviewStatus(item, locale)}
                    </em>
                  </td>
                  <td>{date(item.reviewEvents?.[0]?.reviewedAt ?? item.reviewEvents?.[0]?.requestedAt)}</td>
                  <td>
                    <Link href={item.href} className="client-ghost-link" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${item.title}`}>
                      {ar ? "فتح" : "Ouvrir"}
                    </Link>
                  </td>
                </tr>
              ))}
            />
          )}
          <CatalogServerPagination page={workspace.serverPage} locale={locale} query={`?${paginationQuery}`} />
        </article>
        {selected ? (
          <aside className="client-card" aria-labelledby="validation-review">
            <WorkspaceHeading id="validation-review" Icon={MessageSquare} tone={toFix ? "coral" : "mint"} title={selected.title} detail={[kindLabel(selected.kind, locale), selected.subcategory ?? selected.category].filter(Boolean).join(" · ")} />
            <h3>{c.lastComment}</h3>
            <p dir="auto">{selected.reviewEvents?.[0]?.comment ?? c.noComment}</p>
            {toFix ? (
              <ol className="ws-steps">
                <li>
                  <span>{ar ? "اقرؤوا تعليق Matricia أعلاه." : "Lisez le commentaire de Matricia ci-dessus."}</span>
                </li>
                <li>
                  <span>{ar ? "صححوا النقاط المذكورة فقط." : "Corrigez seulement les points cités."}</span>
                </li>
                <li>
                  <span>{ar ? "أرسلوه من جديد إلى Matricia." : "Renvoyez l’élément à Matricia."}</span>
                </li>
              </ol>
            ) : null}
            <Link href={selected.href} className="client-cta">
              {selected.status === "PUBLISHED" || selected.status === "APPROVED" ? c.seeApproved : toFix ? c.fixDraft : c.editDraft}
            </Link>
            <h3>{c.reviewTimeline}</h3>
            {(selected.reviewEvents?.length ?? 0) > 0 ? (
              <ol className="ws-timeline">
                {selected.reviewEvents?.map((event, index) => (
                  <li key={event.id} data-state={index === 0 ? "current" : "done"}>
                    <span>
                      <strong>{catalogStatusLabel(event.status, locale)}</strong>
                      <small>
                        {date(event.requestedAt)}
                        {event.reviewedAt ? ` → ${date(event.reviewedAt)}` : ""}
                      </small>
                      {index > 0 && event.comment ? <small dir="auto">{event.comment}</small> : null}
                      <FranchiseReviewDiff franchiseId={workspace.mandate.franchiseId} requestId={event.id} locale={locale} />
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="client-access-note">{ar ? "لم يُرسل هذا العنصر إلى Matricia بعد." : "Cet élément n’a pas encore été envoyé à Matricia."}</p>
            )}
          </aside>
        ) : null}
      </section>
    </main>
  );
}

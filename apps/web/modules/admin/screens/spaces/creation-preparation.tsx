import { PagedTable } from "@/modules/shared/ui/paged-rows";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import { CheckCircle2,FileStack,ListChecks } from "lucide-react";
import { nextStepCandidates,nextStepCopy } from "@/modules/admin/data/spaces/next-steps";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import type { SpaceSnapshot } from "@/modules/admin/data/spaces/space-data";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";

type Candidate = { id: string; label: string; detail?: string; status: string; href: string };
type Pathway = { href: string; label: string; primary?: boolean };

function Pathways({ items }: { items: Pathway[] }) {
  if (!items.length) return null;
  return (
    <div className="admin-prep-pathways">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={item.primary ? "admin-primary-cta" : "admin-soft-cta"}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

function CandidateTable({
  locale,
  candidates,
  label,
}: {
  locale: Locale;
  candidates: Candidate[];
  label?: string;
}) {
  const ar = locale === "ar";
  const withDetail = candidates.some((item) => item.detail);
  if (!candidates.length) {
    return (
      <p role="status" className="admin-prep-empty">
        {ar ? "لا يوجد ملف مصدر." : "Aucun dossier source."}
      </p>
    );
  }

  return (
    <div className="admin-prep-table-wrap">
      <PagedTable className="client-space-table admin-queue-table" locale={locale} label={label ?? (ar ? "الملفات المتاحة" : "Dossiers disponibles")} head={
        <thead>
          <tr>
            <th>{ar ? "الملف" : "Dossier"}</th>
            {withDetail ? <th>{ar ? "الوضعية" : "Situation"}</th> : null}
            <th>{ar ? "الحالة" : "État"}</th>
            <th>{ar ? "إجراءات" : "Actions"}</th>
          </tr>
        </thead>
      } rows={
          candidates.map((item) => (
            <tr key={item.id}>
              <td>
                <Link href={item.href}>
                  <strong>{item.label}</strong>
                </Link>
              </td>
              {withDetail ? <td>{item.detail || "—"}</td> : null}
              <td>
                <span className="client-status-chip" data-tone={statusTone(item.status)}>
                  {localizeStatus(item.status, locale)}
                </span>
              </td>
              <td>
                <div className="admin-prep-row-actions">
                  <Link href={item.href} className="admin-soft-cta">
                    {ar ? "فتح الملف" : "Ouvrir le dossier"}
                  </Link>
                </div>
              </td>
            </tr>
          ))} />
    </div>
  );
}

/** What the « next step » button opens: the records where that step is missing, and who has to take it. */
export function CreationPreparation({ locale, query, space, snapshot }: { locale: Locale; query: string; space: AdminSpaceId; snapshot: SpaceSnapshot }) {
  const ar = locale === "ar";
  const copy = nextStepCopy(locale, query, space);
  const candidates: Candidate[] = nextStepCandidates(locale, query, space, snapshot.supervision, snapshot.rows);
  const back = (
    <Link href={`/${locale}/administration/${space}${query}`} className="admin-soft-cta">
      {ar ? "العودة إلى القائمة" : "Retour à la liste"}
    </Link>
  );
  return (
    <div className="client-page" data-admin-layout="governed-preparation">
      <section className="client-card admin-prep-board">
        <dl className="admin-prep-roles">
          <div><dt>{ar ? "من يتصرف" : "Qui agit"}</dt><dd>{copy.who}</dd></div>
          <div><dt>{ar ? "دور الإدارة" : "Votre rôle"}</dt><dd>{copy.admin}</dd></div>
        </dl>
        <Pathways items={copy.pathways} />
      </section>
      {candidates.length === 0 ? (
        <WorkspaceEmpty Icon={CheckCircle2} title={copy.empty}>{back}</WorkspaceEmpty>
      ) : (
        <section className="client-card client-stack" aria-labelledby="preparation-list">
          <WorkspaceHeading id="preparation-list" Icon={ListChecks} tone="coral" title={`${copy.list} (${candidates.length})`}>{back}</WorkspaceHeading>
          <CandidateTable locale={locale} candidates={candidates} label={copy.list} />
        </section>
      )}
    </div>
  );
}

export function DocumentSharePreparation({ locale, query, snapshot }: { locale: Locale; query: string; snapshot: SpaceSnapshot }) {
  const ar = locale === "ar";
  const candidates: Candidate[] = snapshot.rows.map((row) => ({
    id: row.id,
    label: row.title,
    status: row.status,
    href: `/${locale}/administration/documents/${row.id}/reutilisation${query}`,
  }));
  return (
    <div className="client-page">
      <section className="client-card client-stack">
        <WorkspaceHeading id="share-document" Icon={FileStack} tone="peach" title={ar ? "اختاروا الوثيقة" : "Choisissez le document"} detail={ar ? "لا يُستورد أي ملف: يُطلب من المالك السماح باستخدام وثيقته في ملف آخر." : "Aucun fichier n’est importé : on demande au propriétaire d’autoriser son usage dans un autre dossier."} />
                {candidates.length ? (
          <div>
            <CandidateTable locale={locale} candidates={candidates} label={ar ? "الوثائق المتاحة" : "Documents disponibles"} />
          </div>
        ) : (
          <WorkspaceEmpty
            Icon={FileStack}
            title={ar ? "لا توجد وثيقة متاحة." : "Aucun document disponible."}
            detail={ar ? "يلزم أولاً استيراد وثيقة من خزينة مالكها." : "Une pièce doit d’abord être importée dans le coffre de son propriétaire."}
          />
        )}
        <p className="admin-prep-back">
          <Link href={`/${locale}/administration/documents${query}`} className="client-ghost-link">
            {ar ? "العودة إلى الوثائق" : "Retourner aux documents"}
          </Link>
        </p>
      </section>
    </div>
  );
}

import { readableDate } from "@/modules/shared/lib/format/readable";
import Link from "@/modules/shared/ui/intent-link";
import { SearchX,Undo2 } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";
import type { Metadata } from "next";
import { notFound,redirect } from "next/navigation";
import { buildCreditNotesView,creditNotesHref,parseCreditNoteFilter } from "@/modules/admin/data/providers/credit-notes-view";
import { loadAdminProviderMoney } from "@/modules/admin/data/providers/repository";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { formatMinorAmount } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "ar" ? "الإشعارات الدائنة" : "Avoirs" };
}

export default async function AdminCreditNotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string; organizationId?: string }>;
}) {
  const [{ locale }, raw] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const fr = locale !== "ar";
  const filter = parseCreditNoteFilter(raw);
  const selfPath = creditNotesHref(locale, filter, filter.page);
  const space = await resolveAdminSpace({ locale, organizationId: raw.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: selfPath }));
  const result = await loadAdminProviderMoney();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  const view = result.status === "success" ? buildCreditNotesView(result.dashboard.creditNotes, filter) : null;
  const truncated = result.status === "success" && result.dashboard.limitsReached.length > 0;

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="finance"
      alternateHref={creditNotesHref(fr ? "ar" : "fr", filter, filter.page)}
      title={fr ? "Avoirs" : "الإشعارات الدائنة"}
      lead={fr ? "Avoirs émis sur les factures des sous-traitants. Lecture seule : un avoir s’émet depuis la facture concernée." : "الإشعارات الدائنة الصادرة على فواتير المقاولين. قراءة فقط: يصدر الإشعار من الفاتورة المعنية."}
    >
      <div className="client-page">
        {!view ? (
          <AdminAccessIssue
            locale={locale}
            kind={adminAccessIssueFromReason(result.status === "error" ? result.reason : null)}
            retryHref={selfPath}
            requiredRole={fr ? "Administrateur ou responsable finance" : "مسؤول أو مسؤول المالية"}
          />
        ) : (
          <>
            {truncated ? (
              <p role="status" className="client-card">
                {fr ? "Le volume dépasse la limite d’affichage : affinez la recherche ou utilisez l’export comptable." : "الحجم يتجاوز حد العرض: دقّق البحث أو استعمل التصدير المحاسبي."}
              </p>
            ) : null}
            {view.rows.length === 0 && !filter.q ? null : (
              <form method="get" role="search" className="client-card ws-form">
                <WorkspaceField wide id="credit-note-search" label={fr ? "Rechercher" : "بحث"} hint={fr ? "Numéro d’avoir, numéro de facture ou nom du sous-traitant." : "رقم الإشعار أو رقم الفاتورة أو اسم المقاول."}>
                  <input id="credit-note-search" name="q" type="search" defaultValue={filter.q} maxLength={120} aria-describedby="credit-note-search-hint" />
                </WorkspaceField>
                <div className="ws-form__foot"><button type="submit" className="admin-primary-cta">{fr ? "Rechercher" : "بحث"}</button></div>
              </form>
            )}
            <WorkspaceFigures title={fr ? "Totaux des avoirs" : "مجاميع الإشعارات"} items={view.totalsByCurrency.map((total) => ({ id: total.currency, label: fr ? "Montant total des avoirs" : "مجموع الإشعارات الدائنة", value: formatMinorAmount(total.totalMinor, total.currency, locale), note: fr ? `${total.count} avoir${total.count > 1 ? "s" : ""}` : `عدد الإشعارات: ${total.count}`, tone: "coral" as const, Icon: Undo2 }))} />
            {view.rows.length === 0 ? (
              filter.q ? (
                <WorkspaceEmpty Icon={SearchX} title={fr ? "Aucun avoir ne correspond à cette recherche" : "لا يوجد إشعار يطابق هذا البحث"}>
                  <Link className="admin-primary-cta" href={`/${locale}/administration/finance/avoirs`}>{fr ? "Voir tous les avoirs" : "عرض كل الإشعارات"}</Link>
                </WorkspaceEmpty>
              ) : (
                <WorkspaceEmpty Icon={Undo2} title={fr ? "Aucun avoir n’a encore été émis" : "لم يصدر أي إشعار دائن بعد"} detail={fr ? "Un avoir corrige une facture déjà envoyée à un sous-traitant. Ouvrez le dossier du sous-traitant, puis la facture à corriger." : "يصحح الإشعار الدائن فاتورة أُرسلت إلى مقاول. افتحوا ملف المقاول ثم الفاتورة المعنية."}>
                  <Link className="admin-primary-cta" href={`/${locale}/administration/finance/prestataires`}>{fr ? "Choisir un sous-traitant" : "اختيار مقاول"}</Link>
                </WorkspaceEmpty>
              )
            ) : (
              <div className="client-card overflow-x-auto" role="region" aria-label={fr ? "Liste des avoirs" : "قائمة الإشعارات"} tabIndex={0}>
                <table className="admin-table w-full text-sm">
                  <thead>
                    <tr>
                      <th scope="col">{fr ? "Date" : "التاريخ"}</th>
                      <th scope="col">{fr ? "N° d’avoir" : "رقم الإشعار"}</th>
                      <th scope="col">{fr ? "Facture" : "الفاتورة"}</th>
                      <th scope="col">{fr ? "Sous-traitant" : "المقاول"}</th>
                      <th scope="col">{fr ? "Montant" : "المبلغ"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((note) => (
                      <tr key={note.id}>
                        <td>{note.issuedOn?readableDate(note.issuedOn,locale):"—"}</td>
                        <td dir="ltr">{note.number}</td>
                        <td dir="ltr">{note.invoiceNumber}</td>
                        <td><Link href={`/${locale}/administration/entreprises/${note.providerOrganizationId}`}>{note.providerName}</Link></td>
                        <td>{formatMinorAmount(note.totalMinor, note.currency, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {view.pages > 1 ? (
              <nav className="workspace-pager" aria-label={fr ? "Pages des avoirs" : "صفحات الإشعارات"}>
                {view.page > 1 ? <Link href={creditNotesHref(locale, filter, view.page - 1)}>{fr ? "Page précédente" : "الصفحة السابقة"}</Link> : null}
                <span>{fr ? `Page ${view.page} sur ${view.pages}` : `الصفحة ${view.page} من ${view.pages}`}</span>
                {view.page < view.pages ? <Link href={creditNotesHref(locale, filter, view.page + 1)}>{fr ? "Page suivante" : "الصفحة التالية"}</Link> : null}
              </nav>
            ) : null}
          </>
        )}
      </div>
    </AdminAppShell>
  );
}

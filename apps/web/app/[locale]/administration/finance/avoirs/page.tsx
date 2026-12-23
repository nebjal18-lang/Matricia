import { readableDate } from "@/modules/shared/lib/format/readable";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { buildCreditNotesView, creditNotesHref, parseCreditNoteFilter } from "@/modules/admin/data/providers/credit-notes-view";
import { loadAdminProviders } from "@/modules/admin/data/providers/repository";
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
  const result = await loadAdminProviders();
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
              <p role="status" className="client-card mb-4 p-4">
                {fr ? "Le volume dépasse la limite d’affichage : affinez la recherche ou utilisez l’export comptable." : "الحجم يتجاوز حد العرض: دقّق البحث أو استعمل التصدير المحاسبي."}
              </p>
            ) : null}
            <form method="get" className="client-card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
              <label className="grid gap-1 text-sm">
                {fr ? "Rechercher (n° d’avoir, n° de facture, sous-traitant)" : "بحث (رقم الإشعار، رقم الفاتورة، المقاول)"}
                <input name="q" defaultValue={filter.q} maxLength={120} className="min-h-11 rounded-md border px-3" />
              </label>
              <button type="submit" className="admin-primary-cta self-end">{fr ? "Rechercher" : "بحث"}</button>
            </form>
            <section className="admin-finance-kpi mb-4 flex flex-wrap gap-3" aria-label={fr ? "Totaux des avoirs" : "مجاميع الإشعارات"}>
              {view.totalsByCurrency.length === 0 ? null : view.totalsByCurrency.map((total) => (
                <p key={total.currency} className="client-card p-4">
                  <strong className="block text-lg">{formatMinorAmount(total.totalMinor, total.currency, locale)}</strong>
                  <span className="text-sm">{fr ? `${total.count} avoir(s)` : `${total.count} إشعار`}</span>
                </p>
              ))}
            </section>
            {view.rows.length === 0 ? (
              <p className="client-card p-4">{filter.q ? (fr ? "Aucun avoir ne correspond à cette recherche." : "لا يوجد إشعار يطابق هذا البحث.") : (fr ? "Aucun avoir n’a encore été émis." : "لم يصدر أي إشعار دائن بعد.")}</p>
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
              <nav className="mt-4 flex gap-4" aria-label={fr ? "Pages des avoirs" : "صفحات الإشعارات"}>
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

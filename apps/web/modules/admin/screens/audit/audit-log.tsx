import Link from "@/modules/shared/ui/intent-link";
import { History,Search } from "lucide-react";
import { auditActionLabel,auditActorLabel,auditPageHref,auditResourceLabel,type AuditEventRow,type AuditQuery } from "@/modules/admin/data/audit/model";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

/** Families offered in the filters: the value is the part of the recorded code they share. */
const SUBJECTS = [
  ["client_compliance", "Conformité des clients", "امتثال العملاء"],
  ["provider", "Sous-traitants", "المتعاقدون من الباطن"],
  ["franchise", "Franchises", "الامتيازات"],
  ["organization", "Entreprises", "المؤسسات"],
  ["request", "Demandes", "الطلبات"],
  ["rfq", "Mises en relation", "الربط بالمتعاقدين"],
  ["quote", "Devis", "عروض الأسعار"],
  ["contract", "Contrats", "العقود"],
  ["signature", "Signatures", "التوقيعات"],
  ["mission", "Missions et commissions", "المهام والعمولات"],
  ["deliver", "Livrables et preuves", "المخرجات والإثباتات"],
  ["payment", "Paiements", "المدفوعات"],
  ["invoice", "Factures", "الفواتير"],
  ["subscription", "Abonnements", "الاشتراكات"],
  ["dispute", "Litiges", "النزاعات"],
  ["catalog", "Catalogue", "الكتالوج"],
  ["questionnaire", "Questionnaires", "الاستبيانات"],
  ["admin", "Accès et demandes de l’administration", "صلاحيات وطلبات الإدارة"],
] as const;
const EVENTS = [
  ["created", "Création", "إنشاء"],
  ["changed", "Modification", "تعديل"],
  ["submitted", "Envoi", "إرسال"],
  ["proposed", "Proposition", "اقتراح"],
  ["decided", "Décision", "قرار"],
  ["approved", "Approbation", "اعتماد"],
  ["accepted", "Acceptation", "قبول"],
  ["published", "Publication", "نشر"],
  ["signed", "Signature", "توقيع"],
  ["access", "Consultation protégée", "اطلاع محمي"],
  ["archived", "Archivage", "أرشفة"],
  ["revoked", "Retrait d’un droit", "سحب صلاحية"],
] as const;

const copy = {
  fr: {
    filters: "Trouver une action", filtersLead: "Choisissez un sujet, un type d’action, ou les deux.",
    subject: "Sujet", event: "Type d’action", all: "Tous", filter: "Filtrer", reset: "Tout afficher",
    title: "Actions enregistrées", lead: "De la plus récente à la plus ancienne.", page: "Page",
    date: "Date", action: "Action", resource: "Concerne", actor: "Auteur", organization: "Entreprise", platform: "Plateforme", person: "Voir la personne",
    empty: "Aucune action ne correspond", emptyLead: "Changez le sujet ou le type d’action, ou affichez tout le journal.",
    pages: "Pages du journal", previous: "Précédent", next: "Suivant", unnamed: "Voir la fiche",
  },
  ar: {
    filters: "البحث عن إجراء", filtersLead: "اختاروا موضوعاً أو نوع إجراء أو كليهما.",
    subject: "الموضوع", event: "نوع الإجراء", all: "الكل", filter: "تصفية", reset: "عرض الكل",
    title: "الإجراءات المسجلة", lead: "من الأحدث إلى الأقدم.", page: "الصفحة",
    date: "التاريخ", action: "الإجراء", resource: "يخص", actor: "المنفّذ", organization: "المؤسسة", platform: "المنصة", person: "عرض الشخص",
    empty: "لا يوجد إجراء مطابق", emptyLead: "غيّروا الموضوع أو نوع الإجراء، أو اعرضوا السجل كاملاً.",
    pages: "صفحات السجل", previous: "السابق", next: "التالي", unnamed: "عرض البطاقة",
  },
} as const;

type Option = readonly [string, string, string];

function Choice({ name, label, all, value, options, locale }: { name: string; label: string; all: string; value: string; options: readonly Option[]; locale: Locale }) {
  // A link from another screen may carry a precise code: it stays selected instead of being lost silently.
  const known = !value || options.some(([code]) => code === value);
  return (
    <div className="ws-field">
      <label htmlFor={`audit-${name}`}>{label}</label>
      <select id={`audit-${name}`} name={name} defaultValue={value}>
        <option value="">{all}</option>
        {known ? null : <option value={value}>{auditResourceLabel(value, locale)}</option>}
        {options.map(([code, fr, ar]) => <option key={code} value={code}>{locale === "ar" ? ar : fr}</option>)}
      </select>
    </div>
  );
}

export function AuditLog({ locale, query, rows, hasMore, names }: { locale: Locale; query: AuditQuery; rows: readonly AuditEventRow[]; hasMore: boolean; names: Readonly<Record<string, string>> }) {
  const c = copy[locale], filtered = Boolean(query.action || query.resource), home = `/${locale}/administration/audit`;
  return (
    <>
      <section className="client-card" aria-labelledby="audit-filters">
        <WorkspaceHeading id="audit-filters" Icon={Search} title={c.filters} detail={c.filtersLead} />
        <form method="get" className="ws-form" data-inline>
          <Choice name="resource" label={c.subject} all={c.all} value={query.resource} options={SUBJECTS} locale={locale} />
          <Choice name="action" label={c.event} all={c.all} value={query.action} options={EVENTS} locale={locale} />
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta">{c.filter}</button>
            {filtered ? <Link href={home} className="client-ghost-link">{c.reset}</Link> : null}
          </div>
        </form>
      </section>
      {rows.length === 0 ? (
        <WorkspaceEmpty Icon={History} title={c.empty} detail={c.emptyLead}><Link href={home} className="client-ghost-link">{c.reset}</Link></WorkspaceEmpty>
      ) : (
        <section className="client-card" aria-labelledby="audit-rows">
          <WorkspaceHeading id="audit-rows" Icon={History} tone="mint" title={c.title} detail={c.lead} />
          <div className="client-table-wrap" role="region" aria-label={c.title} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{c.date}</th><th scope="col">{c.action}</th><th scope="col">{c.resource}</th><th scope="col">{c.actor}</th><th scope="col">{c.organization}</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateTimeCasablanca(row.occurred_at, locale)}</td>
                    <td title={row.action}><strong>{auditActionLabel(row.action, locale)}</strong></td>
                    <td title={row.resource_type}>{auditResourceLabel(row.resource_type, locale)}</td>
                    <td>{row.actor_type === "USER" && row.actor_user_id ? <Link href={`/${locale}/administration/utilisateurs/${row.actor_user_id}`} prefetch={false}>{c.person}</Link> : auditActorLabel(row.actor_type, locale)}</td>
                    <td>{row.organization_id ? <Link href={`/${locale}/administration/entreprises/${row.organization_id}`} prefetch={false}>{names[row.organization_id] ?? c.unnamed}</Link> : c.platform}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {query.page > 1 || hasMore ? (
            <nav className="workspace-pager" aria-label={c.pages}>
              {query.page > 1 ? <Link href={auditPageHref(locale, query, query.page - 1)}>{c.previous}</Link> : <span aria-disabled="true">{c.previous}</span>}
              <p>{c.page} {query.page}</p>
              {hasMore ? <Link href={auditPageHref(locale, query, query.page + 1)}>{c.next}</Link> : <span aria-disabled="true">{c.next}</span>}
            </nav>
          ) : null}
        </section>
      )}
    </>
  );
}

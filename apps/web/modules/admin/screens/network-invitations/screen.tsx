import Link from "@/modules/shared/ui/intent-link";
import { Building2,CheckCircle2,Clock3,MailOpen,MailPlus,ShieldCheck,UserCheck } from "lucide-react";

import type { NetworkInvitationRow } from "@/modules/admin/screens/network-invitations/load";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const waiting = new Set(["QUEUED", "SENT", "OPENED"]);

function tone(status: string) {
  return status === "REGISTERED" ? "mint" : status === "EXPIRED" || status === "REVOKED" ? "coral" : status === "OPENED" ? "violet" : "peach";
}

/** What the franchise invited, how far each contact went, and where the admin takes over. */
export function NetworkInvitationsScreen({ locale, query, rows }: { locale: Locale; query: string; rows: NetworkInvitationRow[] }) {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const registered = rows.filter((row) => row.status === "REGISTERED").length;
  const day = (value: string | null) => (value ? formatDateTimeCasablanca(value, locale) : "—");
  const last = (row: NetworkInvitationRow) => row.registeredAt ?? row.openedAt ?? row.sentAt ?? row.queuedAt;
  const next = [
    { id: "companies", href: "entreprises", Icon: Building2, label: t("Voir les entreprises inscrites", "عرض المؤسسات المسجلة") },
    { id: "clients", href: "conformite-clients", Icon: ShieldCheck, label: t("Vérifier les clients", "التحقق من العملاء") },
    { id: "providers", href: "qualification", Icon: UserCheck, label: t("Vérifier les sous-traitants", "التحقق من المقاولين من الباطن") },
  ];
  return (
    <>
      <WorkspaceFigures
        title={t("Chiffres clés des invitations", "الأرقام الأساسية للدعوات")}
        items={[
          { id: "all", label: t("Invitations envoyées", "دعوات مرسلة"), value: rows.length, tone: "violet", Icon: MailPlus },
          { id: "waiting", label: t("En attente de réponse", "تنتظر الرد"), value: rows.filter((row) => waiting.has(row.status)).length, tone: "peach", Icon: Clock3 },
          { id: "opened", label: t("Ouvertes, pas encore inscrites", "فُتحت دون تسجيل"), value: rows.filter((row) => row.status === "OPENED").length, tone: "coral", Icon: MailOpen },
          { id: "registered", label: t("Inscrites", "مسجلة"), value: registered, note: rows.length ? t(`${registered} sur ${rows.length}`, `${registered} من ${rows.length}`) : undefined, tone: "mint", Icon: CheckCircle2 },
        ]}
      />
      <section className="client-card client-stack" aria-labelledby="network-next">
        <WorkspaceHeading id="network-next" Icon={ShieldCheck} tone="mint" title={t("Après l’inscription", "بعد التسجيل")} detail={t("Quand un invité a déposé ses documents, c’est à vous de les vérifier.", "عندما يودع المدعو وثائقه، يعود إليكم التحقق منها.")} />
        <p className="client-actions">
          {next.map(({ id, href, Icon, label }) => (
            <Link key={id} href={`/${locale}/administration/${href}${query}`} className="admin-soft-cta"><Icon aria-hidden className="size-4" />{label}</Link>
          ))}
        </p>
      </section>
      {rows.length === 0 ? (
        <WorkspaceEmpty Icon={MailPlus} title={t("Aucune invitation envoyée", "لا توجد دعوة مرسلة")} detail={t("Un franchisé invite ses clients et ses sous-traitants depuis son espace, page « Réseau ». Chaque invitation s’affiche ensuite ici.", "يدعو صاحب الامتياز عملاءه ومقاوليه من مساحته، صفحة «الشبكة». ثم تظهر كل دعوة هنا.")} />
      ) : (
        <section className="client-card client-stack" aria-labelledby="network-list">
          <WorkspaceHeading id="network-list" Icon={MailPlus} title={t("Toutes les invitations", "كل الدعوات")} detail={t("La plus récente d’abord. L’adresse est masquée pour protéger la personne.", "الأحدث أولاً. العنوان مخفي لحماية الشخص.")} />
          <PagedTable
            locale={locale}
            label={t("Invitations réseau", "دعوات الشبكة")}
            className="client-space-table"
            head={<thead><tr><th>{t("Contact", "جهة الاتصال")}</th><th>{t("Invité comme", "مدعو بصفة")}</th><th>{t("Par", "من طرف")}</th><th>{t("État", "الحالة")}</th><th>{t("Dernière étape", "آخر مرحلة")}</th><th>{t("Valable jusqu’au", "صالحة إلى")}</th><th>{t("Entreprise", "المؤسسة")}</th></tr></thead>}
            rows={rows.map((row) => (
              <tr key={row.id}>
                <td data-label={t("Contact", "جهة الاتصال")}><bdi dir="ltr">{row.contactEmailMasked}</bdi></td>
                <td data-label={t("Invité comme", "مدعو بصفة")}>{row.prospectType === "CLIENT" ? t("Client", "عميل") : t("Sous-traitant", "مقاول من الباطن")}</td>
                <td data-label={t("Par", "من طرف")}>{row.operatorLabel}</td>
                <td data-label={t("État", "الحالة")}><span className="client-status-chip" data-tone={tone(row.status)}>{row.statusLabel}</span></td>
                <td data-label={t("Dernière étape", "آخر مرحلة")}><time dateTime={last(row)}>{day(last(row))}</time></td>
                <td data-label={t("Valable jusqu’au", "صالحة إلى")}>{waiting.has(row.status) ? <time dateTime={row.expiresAt}>{day(row.expiresAt)}</time> : "—"}</td>
                <td data-label={t("Entreprise", "المؤسسة")}>{row.referralOrganizationId ? <Link className="client-text-link" href={`/${locale}/administration/entreprises/${row.referralOrganizationId}${query}`}>{t("Voir la fiche", "عرض البطاقة")}</Link> : "—"}</td>
              </tr>
            ))}
          />
        </section>
      )}
    </>
  );
}

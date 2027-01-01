import Link from "@/modules/shared/ui/intent-link";
import { FileWarning,Gavel,Inbox,Search,UsersRound } from "lucide-react";
import type { AdminClientCase } from "@/modules/admin/data/clients/model";
import { actorOrganizationLabel,adminFixturesHiddenLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { filterClientDirectory,matchClientCase } from "@/modules/admin/data/spaces/client-directory-filter";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { AdminSupervisionDashboard } from "@/modules/admin/data/supervision/types";
import { getComplianceMessages } from "@/modules/admin/screens/conformite-clients/messages";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { TestAccounts } from "@/modules/shared/lib/test-accounts";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

type Organization = AdminSupervisionDashboard["organizations"][number];

/** The one thing to do next for a client, with the page where it is done. */
function nextStep(organization: Organization, file: AdminClientCase | undefined, base: string, query: string, locale: Locale): readonly [label: string, href: string | null] {
  const ar = locale === "ar";
  const caseHref = file ? `${base}/conformite-clients/${file.id}${query}` : null;
  if (file?.status === "UNDER_REVIEW") return [ar ? "اتخاذ القرار" : "Décider de son dossier", caseHref];
  if (file?.status === "RESPONSE_RECEIVED") return [ar ? "قراءة جوابه" : "Lire sa réponse", caseHref];
  if (organization.open_disputes > 0) return [ar ? "متابعة نزاعه" : "Suivre son litige", `${base}/parcours${query}`];
  if (file?.status === "QUESTION_REQUIRED") return [ar ? "بانتظار جوابه" : "Attendre sa réponse", null];
  if (!file || file.status === "DOCUMENTS_REQUIRED" || file.status === "PROFILE_IN_PROGRESS") return [ar ? "بانتظار وثائقه" : "Attendre ses documents", null];
  return [ar ? "لا شيء" : "Rien à faire", null];
}

export function ClientsBoard({
  testAccounts,
  locale,
  query,
  organizations,
  cases,
  search,
  filters,
  includeFixtures = false,
}: {
  testAccounts?: TestAccounts | undefined;
  locale: Locale;
  query: string;
  organizations: AdminSupervisionDashboard["organizations"];
  cases: AdminClientCase[];
  search?: string | undefined;
  filters?: { status?: string | undefined; compliance?: string | undefined } | undefined;
  includeFixtures?: boolean;
}) {
  const ar = locale === "ar";
  const messages = getComplianceMessages(locale);
  const base = `/${locale}/administration`;
  const verification = (status: string | undefined) => (!status || status === "NONE" ? (ar ? "لم يبدأ" : "Pas commencée") : (messages.statuses[status as keyof typeof messages.statuses] ?? localizeStatus(status, locale)));
  const { directory, filtered, showFixtures } = filterClientDirectory(organizations, cases, { testAccounts, search, status: filters?.status, compliance: filters?.compliance, includeFixtures });
  const hidden = organizations.length - directory.length;
  const statuses = [...new Set(directory.map((item) => item.status))].sort();
  const files = new Map(directory.map((item) => [item.id, matchClientCase(cases, item)]));
  const fileStatuses = [...new Set([...files.values()].map((file) => file?.status ?? "NONE"))].sort();
  const toDecide = [...files.values()].filter((file) => file?.status === "UNDER_REVIEW" || file?.status === "RESPONSE_RECEIVED").length;
  const requests = directory.reduce((sum, item) => sum + item.open_requests, 0);
  const disputes = directory.reduce((sum, item) => sum + item.open_disputes, 0);
  // Row links keep the chosen organisation, never the filters of this list.
  const kept = new URLSearchParams(query);
  for (const key of ["q", "status", "compliance", "fixtures"]) kept.delete(key);
  const rowQuery = kept.size ? `?${kept}` : "";
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures
        title={ar ? "العملاء بالأرقام" : "Les clients en chiffres"}
        items={[
          { id: "clients", label: ar ? "العملاء" : "Clients", value: directory.length, tone: "violet", Icon: UsersRound },
          { id: "decide", label: ar ? "ملفات للبت" : "Dossiers à décider", value: toDecide, tone: "coral", Icon: FileWarning, href: `${base}/conformite-clients` },
          { id: "requests", label: ar ? "طلبات مفتوحة" : "Demandes ouvertes", value: requests, tone: "peach", Icon: Inbox, href: `${base}/parcours` },
          { id: "disputes", label: ar ? "نزاعات مفتوحة" : "Litiges ouverts", value: disputes, tone: disputes ? "coral" : "mint", Icon: Gavel },
        ]}
      />
      <section className="client-card" aria-labelledby="clients-list">
        <WorkspaceHeading
          id="clients-list"
          Icon={UsersRound}
          title={ar ? "كل العملاء" : "Tous les clients"}
          detail={plural(filtered.length, locale, { one: "{n} client affiché", other: "{n} clients affichés" }, { one: "عميل واحد معروض", two: "عميلان معروضان", few: "{n} عملاء معروضين", other: "{n} عميلا معروضا" })}
        />
        <form key={`clients:${filters?.status ?? "all"}:${filters?.compliance ?? "all"}:${search ?? ""}:${includeFixtures}`} className="ws-form" method="get" action={`${base}/clients`}>
          <WorkspaceField id="clients-search" label={ar ? "الاسم" : "Nom"}>
            <input id="clients-search" name="q" type="search" defaultValue={search} />
          </WorkspaceField>
          <WorkspaceField id="clients-compliance" label={ar ? "التحقق" : "Vérification"}>
            <select id="clients-compliance" name="compliance" defaultValue={filters?.compliance ?? "all"}>
              <option value="all">{ar ? "الكل" : "Toutes"}</option>
              {fileStatuses.map((status) => (
                <option key={status} value={status}>
                  {verification(status)}
                </option>
              ))}
            </select>
          </WorkspaceField>
          <WorkspaceField id="clients-status" label={ar ? "الحساب" : "Compte"}>
            <select id="clients-status" name="status" defaultValue={filters?.status ?? "all"}>
              <option value="all">{ar ? "الكل" : "Tous"}</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {localizeStatus(status, locale)}
                </option>
              ))}
            </select>
          </WorkspaceField>
          {includeFixtures ? <input type="hidden" name="fixtures" value="1" /> : null}
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta">
              <Search aria-hidden />
              {ar ? "بحث" : "Rechercher"}
            </button>
            <Link href={`${base}/clients`} className="admin-soft-cta">
              {ar ? "مسح" : "Tout afficher"}
            </Link>
          </div>
        </form>
        {hidden > 0 && !showFixtures ? (
          <p role="status" className="client-access-note">
            {adminFixturesHiddenLabel(hidden, locale)}{" "}
            <Link className="client-text-link" href={`${base}/clients?fixtures=1`}>
              {ar ? "إظهارها" : "Les afficher"}
            </Link>
          </p>
        ) : null}
        {filtered.length ? (
          <PagedTable
            locale={locale}
            label={ar ? "العملاء" : "Clients"}
            className="client-space-table"
            head={
              <thead>
                <tr>
                  <th scope="col">{ar ? "العميل" : "Client"}</th>
                  <th scope="col">{ar ? "التحقق" : "Vérification"}</th>
                  <th scope="col">{ar ? "الحساب" : "Compte"}</th>
                  <th scope="col">{ar ? "الخطوة التالية" : "Prochaine étape"}</th>
                  <th scope="col">
                    <span className="sr-only">{ar ? "إجراء" : "Action"}</span>
                  </th>
                </tr>
              </thead>
            }
            rows={filtered.map((item) => {
              const name = actorOrganizationLabel(item.display_name, locale);
              const file = files.get(item.id) ?? undefined;
              const [step, stepHref] = nextStep(item, file, base, rowQuery, locale);
              const activity = [
                item.open_requests ? plural(item.open_requests, locale, { one: "{n} demande ouverte", other: "{n} demandes ouvertes" }, { one: "طلب مفتوح", two: "طلبان مفتوحان", few: "{n} طلبات مفتوحة", other: "{n} طلبا مفتوحا" }) : null,
                item.open_disputes ? plural(item.open_disputes, locale, { one: "{n} litige", other: "{n} litiges" }, { one: "نزاع واحد", two: "نزاعان", few: "{n} نزاعات", other: "{n} نزاعا" }) : null,
              ].filter(Boolean);
              return (
                <tr key={item.id}>
                  <td>
                    <strong>{name}</strong>
                    <small className="ws-cell-note">{activity.length ? activity.join(" · ") : ar ? "لا طلب ولا نزاع مفتوح" : "Aucune demande ni litige en cours"}</small>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={file ? statusTone(file.status) : "violet"}>
                      {verification(file?.status)}
                    </span>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={statusTone(item.status)}>
                      {localizeStatus(item.status, locale)}
                    </span>
                  </td>
                  <td>
                    {stepHref ? (
                      <Link href={stepHref} className="client-text-link">
                        {step}
                      </Link>
                    ) : (
                      step
                    )}
                  </td>
                  <td>
                    <Link href={`${base}/entreprises/${item.id}${rowQuery}`} className="admin-soft-cta" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${name}`}>
                      {ar ? "فتح" : "Ouvrir"}
                    </Link>
                  </td>
                </tr>
              );
            })}
          />
        ) : (
          <WorkspaceEmpty
            Icon={UsersRound}
            title={ar ? "لا يوجد عميل" : "Aucun client"}
            detail={directory.length ? (ar ? "لا يطابق أي عميل هذا البحث." : "Aucun client ne correspond à cette recherche.") : ar ? "ادعوا عميلكم الأول." : "Invitez votre premier client."}
          />
        )}
      </section>
    </div>
  );
}

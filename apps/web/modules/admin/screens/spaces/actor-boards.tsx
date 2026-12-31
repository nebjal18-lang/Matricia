import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { type TestAccounts } from "@/modules/shared/lib/test-accounts";
import Link from "@/modules/shared/ui/intent-link";
import {
Mail,ShieldCheck,
UserRound,
Users,
UserX
} from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { SafeInvitation } from "@/app/[locale]/invitations/actions";
import { getInvitationMessages } from "@/app/[locale]/invitations/messages";
import { actorCopy } from "@/modules/admin/data/spaces/actors-copy";
import { type ActorUserRow } from "@/modules/admin/data/spaces/actors-repository";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { groupActorAccounts,matchesActorUser } from "@/modules/admin/data/spaces/actor-user-model";
import {
actorAccountTitle,
actorAvatarInitial,
actorMembershipOrganizationsLabel,
actorMembershipRolesLabel,
actorOrganizationLabel,
actorRolesLabel,adminFixturesHiddenLabel,
isAdminDirectoryFixture
} from "@/modules/admin/data/spaces/actor-presentation";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { ActorIntentForm } from "@/modules/admin/screens/spaces/actor-forms";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";

function organizationQuery(query: string, organizationId: string | null) {
  const params = new URLSearchParams(query);
  if (organizationId) params.set("organizationId", organizationId);
  else params.delete("organizationId");
  const value = params.toString();
  return value ? `?${value}` : "";
}
function noOrganization(locale: Locale) {
  return locale === "ar" ? "بدون مؤسسة" : "Sans organisation";
}
function accountStatusLabel(status: string, locale: Locale) {
  const extra: Record<string, readonly [string, string]> = {
    REVOKED: ["Accès retiré", "وصول مسحوب"],
    DELETED: ["Compte supprimé", "حساب محذوف"],
    PENDING_CONFIRMATION: ["Confirmation attendue", "بانتظار التأكيد"],
  };
  return extra[status]?.[locale === "ar" ? 1 : 0] ?? workflowStatusLabel(status, locale);
}
function accountLastSignIn(value: string | null | undefined, locale: Locale) {
  if (!value || !Number.isFinite(Date.parse(value))) return locale === "ar" ? "غير مسجّل" : "Non communiquée";
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}


function statusTone(status: string): "mint" | "sky" | "peach" | "violet" {
  const key = status.toUpperCase();
  if (key === "ACTIVE" || key === "VERIFIED" || key === "TERMINE" || key === "DONE") return "mint";
  if (key === "PENDING" || key === "UNDER_REVIEW" || key === "IN_REVIEW") return "violet";
  if (key === "SUSPENDED" || key === "REJECTED" || key === "INACTIVE") return "peach";
  return "sky";
}

/** Column « Pièces attendues »: deposited types, else expected set — never a false “not visible” message. */
export function UsersBoard({
  locale,
  query,
  users,
  invites,
  search,
  filters,
  page = 1,
  includeFixtures = false,
  testAccounts,
}: {
  testAccounts?: TestAccounts | undefined;
  locale: Locale;
  query: string;
  users: ActorUserRow[];
  invites: SafeInvitation[];
  page?: number;
  search?: string;
  filters?: { org?: string; role?: string; status?: string };
  includeFixtures?: boolean;
}) {
  const a = actorCopy(locale);
  const c = adminCopy(locale);
  const inviteMessages = getInvitationMessages(locale);
  const showFixtures = includeFixtures || Boolean(search?.trim());
  const directory = showFixtures ? users : users.filter((row) => !isAdminDirectoryFixture(row, testAccounts));
  const hiddenFixtureAccounts = new Set(users.filter((row) => isAdminDirectoryFixture(row, testAccounts)).map((row) => row.userId)).size;
  const orgs = [
    ...new Map(directory.flatMap((row) => (row.organizationId && row.organizationName ? [[row.organizationId, { id: row.organizationId, name: row.organizationName }] as const] : []))).values(),
  ].sort((left, right) => left.name.localeCompare(right.name));
  const roles = [...new Set(directory.flatMap((row) => [...row.roles, ...(row.platformRoles ?? [])]))].sort();
  const statuses = [...new Set(directory.map((row) => row.accountStatus ?? row.status))].sort();
  const filteredRows = directory.filter((row) => matchesActorUser(row, filters, search));
  const accounts = groupActorAccounts(filteredRows);
  const pageCount = Math.max(1, Math.ceil(accounts.length / 20));
  const currentPage = Math.min(pageCount, Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1));
  const visible = accounts.slice((currentPage - 1) * 20, currentPage * 20);
  const pageHref = (number: number) => {
    const params = new URLSearchParams(query);
    if (search) params.set("q", search);
    for (const [key, value] of Object.entries(filters ?? {})) if (value) params.set(key, value);
    if (includeFixtures) params.set("fixtures", "1");
    params.set("page", String(number));
    return `/${locale}/administration/utilisateurs?${params.toString()}`;
  };
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const everyone = groupActorAccounts(directory);
  const filtered = Boolean(search?.trim()) || Object.values(filters ?? {}).some((value) => value && value !== "all");
  return (
    <div className="client-page">
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "accounts", label: t("Comptes", "الحسابات"), value: everyone.length, tone: "violet", Icon: Users },
          { id: "waiting", label: t("E-mail à confirmer", "بريد ينتظر التأكيد"), value: everyone.filter((item) => item.accountStatus === "PENDING_CONFIRMATION").length, tone: "peach", Icon: Mail },
          { id: "suspended", label: t("Comptes suspendus", "حسابات معلقة"), value: everyone.filter((item) => item.accountStatus === "SUSPENDED").length, tone: "coral", Icon: UserX },
          { id: "protected", label: t("Avec double vérification", "بتحقق مزدوج"), value: everyone.filter((item) => item.mfaStatus === "ENABLED").length, tone: "mint", Icon: ShieldCheck },
        ]}
      />
      <section className="client-card" aria-labelledby="users-list">
        <WorkspaceHeading id="users-list" Icon={Users} title={a.usersCard} detail={a.usersCardLead}>
          <Link className="admin-soft-cta" href={`/${locale}/administration/utilisateurs/acces`}>
            {t("Demandes d’accès à décider", "طلبات وصول تنتظر القرار")}
          </Link>
        </WorkspaceHeading>
        <form
          key={`users:${filters?.org ?? "all"}:${filters?.role ?? "all"}:${filters?.status ?? "all"}:${search ?? ""}:${includeFixtures ? "1" : "0"}:${currentPage}`}
          className="ws-form"
          method="get"
          role="search"
          action={`/${locale}/administration/utilisateurs`}
        >
          <WorkspaceField id="users-search" label={t("Nom, e-mail ou entreprise", "الاسم أو البريد أو المؤسسة")}>
            <input id="users-search" name="q" type="search" defaultValue={search} />
          </WorkspaceField>
          <WorkspaceField id="users-org" label={t("Entreprise", "المؤسسة")}>
            <select id="users-org" name="org" defaultValue={filters?.org ?? "all"}>
              <option value="all">{t("Toutes", "الكل")}</option>
              <option value="unassigned">{noOrganization(locale)}</option>
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {actorOrganizationLabel(org.name, locale)}
                </option>
              ))}
            </select>
          </WorkspaceField>
          <WorkspaceField id="users-role" label={t("Rôle", "الدور")}>
            <select id="users-role" name="role" defaultValue={filters?.role ?? "all"}>
              <option value="all">{t("Tous", "الكل")}</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {actorRolesLabel([role], locale)}
                </option>
              ))}
            </select>
          </WorkspaceField>
          <WorkspaceField id="users-status" label={t("État", "الحالة")}>
            <select id="users-status" name="status" defaultValue={filters?.status ?? "all"}>
              <option value="all">{t("Tous", "الكل")}</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {accountStatusLabel(status, locale)}
                </option>
              ))}
            </select>
          </WorkspaceField>
          {includeFixtures ? <input type="hidden" name="fixtures" value="1" /> : null}
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta">
              {t("Rechercher", "بحث")}
            </button>
            {filtered ? (
              <Link href={`/${locale}/administration/utilisateurs`} className="admin-soft-cta">
                {t("Tout afficher", "عرض الكل")}
              </Link>
            ) : null}
          </div>
        </form>
        {hiddenFixtureAccounts > 0 && !showFixtures ? (
          <p role="status" className="client-access-note">
            {adminFixturesHiddenLabel(hiddenFixtureAccounts, locale)}{" "}
            <Link className="client-text-link" href={`/${locale}/administration/utilisateurs?fixtures=1${search ? `&q=${encodeURIComponent(search)}` : ""}`}>
              {t("Les afficher", "إظهارها")}
            </Link>
          </p>
        ) : null}
        {accounts.length === 0 ? (
          <div className="admin-empty-card">
            <UserRound className="size-6" aria-hidden />
            <h3>{a.noUser}</h3>
            <p>{a.noUserLead}</p>
            <Link href={`/${locale}/administration/utilisateurs`} className="admin-soft-cta">
              {t("Tout afficher", "عرض الكل")}
            </Link>
          </div>
        ) : (
          <PagedTable
            locale={locale}
            label={t("Liste des utilisateurs", "قائمة المستخدمين")}
            className="client-space-table"
            head={
              <thead>
                <tr>
                  <th>{a.user}</th>
                  <th>{t("Entreprise", "المؤسسة")}</th>
                  <th>{t("Rôles", "الأدوار")}</th>
                  <th>{t("État", "الحالة")}</th>
                  <th>{t("Dernière connexion", "آخر دخول")}</th>
                  <th>{t("Double vérification", "التحقق المزدوج")}</th>
                  <th>{c.actions}</th>
                </tr>
              </thead>
            }
            rows={visible.map((account) => {
              const title = actorAccountTitle(account, locale);
              const primaryOrgId = account.memberships.find((item) => item.organizationId)?.organizationId ?? null;
              const fiche = `/${locale}/administration/utilisateurs/${account.userId}`;
              return (
                <tr key={account.userId}>
                  <td>
                    <span className="client-doc-cell admin-identity-cell">
                      <span className="client-avatar" data-tone="violet" aria-hidden>
                        {actorAvatarInitial(account, locale)}
                      </span>
                      <span className="admin-identity-stack">
                        <strong className="admin-identity-name">{title}</strong>
                        {account.email ? (
                          <span className="admin-identity-email" dir="ltr">
                            {account.email}
                          </span>
                        ) : null}
                        {account.phone ? (
                          <span className="admin-identity-meta" dir="ltr">
                            {account.phone}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="admin-identity-stack">
                      <span>{actorMembershipOrganizationsLabel(account.memberships, locale)}</span>
                      {account.memberships.length > 1 ? <small>{t(`${account.memberships.length} entreprises`, `${account.memberships.length} مؤسسات`)}</small> : null}
                    </span>
                  </td>
                  <td>
                    <span className="admin-identity-stack">
                      {account.memberships.some((item) => item.roles.length) ? <span>{actorMembershipRolesLabel(account.memberships, locale)}</span> : null}
                      {account.platformRoles.length ? (
                        <span className="client-status-chip" data-tone="violet">
                          {actorRolesLabel(account.platformRoles, locale)}
                        </span>
                      ) : null}
                      {account.platformRoles.length || account.memberships.some((item) => item.roles.length) ? null : <span>{t("Aucun rôle", "بدون دور")}</span>}
                    </span>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={statusTone(account.accountStatus ?? "UNKNOWN")}>
                      {accountStatusLabel(account.accountStatus ?? "UNKNOWN", locale)}
                    </span>
                  </td>
                  <td>{account.lastSignInAt ? accountLastSignIn(account.lastSignInAt, locale) : t("Jamais", "أبداً")}</td>
                  <td>
                    {account.mfaStatus === "ENABLED" ? (
                      <span className="client-status-chip" data-tone="mint">
                        {t("Activée", "مفعّل")}
                      </span>
                    ) : (
                      <span>{account.mfaStatus === "DISABLED" ? t("Non activée", "غير مفعّل") : a.notShown}</span>
                    )}
                  </td>
                  <td>
                    <Link className="admin-soft-cta" href={`${fiche}${organizationQuery(query, primaryOrgId)}`} aria-label={t(`Ouvrir le compte de ${title}`, `فتح حساب ${title}`)}>
                      {t("Ouvrir", "فتح")}
                    </Link>
                  </td>
                </tr>
              );
            })}
          />
        )}
        {pageCount > 1 ? (
          <nav className="workspace-pager" aria-label={t("Pages des utilisateurs", "صفحات المستخدمين")}>
            {currentPage > 1 ? (
              <Link rel="prev" href={pageHref(currentPage - 1)}>
                {t("Précédent", "السابق")}
              </Link>
            ) : null}
            <span>
              {t("Page", "الصفحة")} <bdi>{currentPage}</bdi> {t("sur", "من")} <bdi>{pageCount}</bdi>
            </span>
            {currentPage < pageCount ? (
              <Link rel="next" href={pageHref(currentPage + 1)}>
                {t("Suivant", "التالي")}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
      <WorkspaceDisclosure
        Icon={Mail}
        title={a.pendingInvites}
        detail={invites.length ? t(`${invites.length} en attente de réponse.`, `${invites.length} تنتظر الرد.`) : inviteMessages.managedEmpty}
        open={invites.length > 0}
      >
        {invites.length ? (
          <ul className="ws-cards">
            {invites.slice(0, 6).map((invite) => (
              <li key={invite.id}>
                <div className="ws-cards__head">
                  <h3>{invite.organizationName ?? inviteMessages.unknownOrganization}</h3>
                </div>
                <p>{invite.roles[0] ? inviteMessages.roles[invite.roles[0]] : inviteMessages.noRoles}</p>
                <div className="ws-form__foot">
                  <ActorIntentForm
                    locale={locale}
                    resourceId={invite.id}
                    resourceType="INVITATION"
                    intent="CHANGE_CONFIGURATION"
                    reason="Renvoi d’invitation demandé depuis l’administration."
                    label={a.resend}
                  />
                  <ActorIntentForm
                    locale={locale}
                    resourceId={invite.id}
                    resourceType="INVITATION"
                    intent="RESTRICT_ENTITY"
                    reason="Annulation d’invitation demandée depuis l’administration."
                    label={a.cancelInvite}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <Link className="admin-soft-cta" href={`/${locale}/invitations`}>
          {t("Voir toutes les invitations", "عرض كل الدعوات")}
        </Link>
      </WorkspaceDisclosure>
    </div>
  );
}

import Link from "@/modules/shared/ui/intent-link";
import { Activity,Building2,KeyRound,Monitor,ShieldCheck,UserRound } from "lucide-react";
import { actorOrganizationLabel,actorRolesLabel } from "@/modules/admin/data/spaces/actor-presentation";
import type { ActorUserRow } from "@/modules/admin/data/spaces/actor-user-model";
import { franchiseOperatorLabel } from "@/modules/admin/data/spaces/franchise-presentation";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { fileActivityLabel } from "@/modules/admin/data/spaces/view-model";
import type { AdminOrganizationFiche } from "@/modules/admin/data/supervision/types";
import { ActorIntentForm } from "@/modules/admin/screens/spaces/actor-forms";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const accountStates: Record<string, readonly [fr: string, ar: string]> = {
  REVOKED: ["Accès retiré", "سحب الوصول"],
  DELETED: ["Compte supprimé", "حساب محذوف"],
  PENDING_CONFIRMATION: ["Confirmation attendue", "بانتظار التأكيد"],
};
const strongRoles = /^(FRANCHISE_|CLIENT_OWNER|CLIENT_ADMIN|PROVIDER_OWNER|PROVIDER_MANAGER)/u;

function stateLabel(status: string, locale: Locale) {
  return accountStates[status]?.[locale === "ar" ? 1 : 0] ?? workflowStatusLabel(status, locale);
}

/** « IT:HATIM_AHMITECH · MA » reads « Hatim Ahmitech (IT) ». */
function franchiseScopeLabel(scope: string, locale: Locale) {
  const [, library, operator] = /^([A-Z]+):([A-Z_]+)/u.exec(scope) ?? [];
  return library && operator ? `${franchiseOperatorLabel(operator, locale)} (${library})` : scope;
}

function withOrganization(query: string, organizationId: string | null) {
  const params = new URLSearchParams(query);
  if (organizationId) params.set("organizationId", organizationId);
  const value = params.toString();
  return value ? `?${value}` : "";
}

/** One person: how to reach them, where they work and with which rights, and how to cut their access. */
export function UserFicheBoard({ locale, query, userId, rows, fiche }: { locale: Locale; query: string; userId: string; rows: ActorUserRow[]; fiche: AdminOrganizationFiche | null }) {
  const ar = locale === "ar";
  const person = rows[0];
  const memberships = rows.filter((row) => row.membershipId !== null && row.organizationId !== null);
  const platformRoles = person?.platformRoles ?? [];
  const status = person?.accountStatus ?? person?.status ?? "UNKNOWN";
  const mfaRequired = platformRoles.length > 0 || memberships.some((row) => row.roles.some((role) => strongRoles.test(role)));
  const mfa =
    person?.mfaStatus === "ENABLED"
      ? (["mint", ar ? "مفعل" : "Activée"] as const)
      : person?.mfaStatus === "DISABLED"
        ? mfaRequired
          ? (["coral", ar ? "إلزامي وغير مفعل" : "Obligatoire, pas activée"] as const)
          : (["peach", ar ? "غير مفعل" : "Pas activée"] as const)
        : (["violet", ar ? "غير معروف" : "Non connue"] as const);
  const asked = new URLSearchParams(query).get("organizationId");
  const target = memberships.find((row) => row.organizationId === asked) ?? (memberships.length === 1 ? memberships[0] : undefined);
  const base = `/${locale}/administration/utilisateurs/${userId}`;
  const signedIn = person?.lastSignInAt && Number.isFinite(Date.parse(person.lastSignInAt)) ? formatDateTimeCasablanca(person.lastSignInAt, locale) : ar ? "لا يوجد دخول مسجل" : "Aucune connexion connue";
  const contact: readonly (readonly [string, React.ReactNode])[] = [
    [ar ? "البريد الإلكتروني" : "E-mail", person?.email?.trim() ? <bdi key="mail">{person.email}</bdi> : ar ? "غير مذكور" : "Non renseigné"],
    [ar ? "الهاتف" : "Téléphone", person?.phone?.trim() ? <bdi key="phone">{person.phone}</bdi> : ar ? "غير مذكور" : "Non renseigné"],
    [ar ? "اللغة" : "Langue", person?.preferredLocale?.startsWith("ar") ? "العربية" : "Français"],
    [ar ? "آخر دخول" : "Dernière connexion", signedIn],
    ...(platformRoles.length ? ([[ar ? "دور في إدارة ماتريسيا" : "Rôle dans l’administration", actorRolesLabel(platformRoles, locale)]] as const) : []),
  ];
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures
        title={ar ? "حساب هذا الشخص" : "Le compte de cette personne"}
        items={[
          { id: "status", label: ar ? "الحساب" : "Compte", value: stateLabel(status, locale), tone: status === "ACTIVE" ? "mint" : "coral", Icon: UserRound },
          { id: "orgs", label: ar ? "المؤسسات" : "Entreprises", value: memberships.length, tone: "violet", Icon: Building2 },
          { id: "mfa", label: ar ? "التحقق بخطوتين" : "Double authentification", value: mfa[1], tone: mfa[0], Icon: ShieldCheck },
          { id: "sessions", label: ar ? "اتصالات مفتوحة" : "Connexions ouvertes", value: person?.sessionCount ?? "—", tone: "peach", Icon: Monitor },
        ]}
      />
      <div className="ws-columns">
        <section className="client-card" aria-labelledby="person-contact">
          <WorkspaceHeading id="person-contact" Icon={UserRound} title={ar ? "التواصل" : "Coordonnées"} />
          <dl className="ws-lines">
            {contact.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="client-card" id="securite-compte" aria-labelledby="person-access">
          <WorkspaceHeading
            id="person-access"
            Icon={KeyRound}
            tone="coral"
            title={ar ? "قطع وصوله" : "Couper son accès"}
            detail={
              target
                ? `${ar ? "يخص" : "Concerne"} ${actorOrganizationLabel(target.organizationName, locale)}. ${ar ? "يسجل الطلب ثم يوافق عليه شخص ثان." : "Votre demande est enregistrée, puis une deuxième personne l’approuve."}`
                : memberships.length
                  ? ar
                    ? "اختاروا المؤسسة المعنية أولا."
                    : "Choisissez d’abord l’entreprise concernée."
                  : ar
                    ? "هذا الشخص لا ينتمي إلى أي مؤسسة."
                    : "Cette personne n’appartient à aucune entreprise."
            }
          />
          {target?.organizationId ? (
            <div className="ws-actions">
              <ActorIntentForm
                locale={locale}
                organizationId={target.organizationId}
                resourceId={userId}
                resourceType="SESSION"
                intent="RESTRICT_ENTITY"
                reason="Révocation de sessions demandée depuis la fiche utilisateur."
                label={ar ? "إغلاق اتصالاته" : "Fermer ses connexions"}
                tone="danger"
              />
              <ActorIntentForm
                locale={locale}
                organizationId={target.organizationId}
                resourceId={userId}
                resourceType="MEMBERSHIP"
                intent="SUSPEND_ENTITY"
                reason="Suspension d’accès demandée depuis la fiche utilisateur."
                label={ar ? "تعليق وصوله" : "Suspendre son accès"}
                tone="danger"
              />
            </div>
          ) : memberships.length ? (
            <div className="ws-actions">
              {memberships.map((row) => (
                <Link key={row.membershipId} href={`${base}${withOrganization(query, row.organizationId)}#securite-compte`} className="admin-soft-cta">
                  {actorOrganizationLabel(row.organizationName, locale)}
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      </div>
      <section className="client-card" id="organisations" aria-labelledby="person-orgs">
        <WorkspaceHeading id="person-orgs" Icon={Building2} title={ar ? "مؤسساته وحقوقه" : "Ses entreprises et ses droits"} detail={ar ? "الحقوق في مؤسسة لا تعطي أي حق في أخرى." : "Un droit dans une entreprise n’en donne aucun dans une autre."} />
        {memberships.length ? (
          <ul className="ws-cards" data-wide="true">
            {memberships.map((row) => {
              const name = actorOrganizationLabel(row.organizationName, locale);
              return (
                <li key={row.membershipId}>
                  <div className="ws-cards__head">
                    <h3>{name}</h3>
                    <span className="client-status-chip" data-tone={statusTone(row.status)}>
                      {stateLabel(row.status, locale)}
                    </span>
                  </div>
                  <dl className="ws-lines">
                    <div>
                      <dt>{ar ? "الدور" : "Rôle"}</dt>
                      <dd>{actorRolesLabel(row.roles, locale)}</dd>
                    </div>
                    {row.franchiseScopes?.length ? (
                      <div>
                        <dt>{ar ? "الامتياز" : "Franchise"}</dt>
                        <dd>{row.franchiseScopes.map((scope) => franchiseScopeLabel(scope, locale)).join(", ")}</dd>
                      </div>
                    ) : row.libraryScopes?.length ? (
                      <div>
                        <dt>{ar ? "المجالات" : "Domaines"}</dt>
                        <dd>{row.libraryScopes.join(", ")}</dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="ws-actions">
                    <Link href={`/${locale}/administration/entreprises/${row.organizationId}`} className="admin-soft-cta" aria-label={`${ar ? "فتح المؤسسة" : "Ouvrir l’entreprise"} — ${name}`}>
                      {ar ? "فتح المؤسسة" : "Ouvrir l’entreprise"}
                    </Link>
                    <Link href={`${base}/roles${withOrganization(query, row.organizationId)}`} className="admin-soft-cta" aria-label={`${ar ? "تغيير الدور" : "Changer le rôle"} — ${name}`}>
                      {ar ? "تغيير الدور" : "Changer le rôle"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="client-access-note">{ar ? "لا ينتمي إلى أي مؤسسة بعد." : "Elle n’a encore rejoint aucune entreprise."}</p>
        )}
      </section>
      {fiche?.timeline.length ? (
        <section className="client-card" aria-labelledby="person-activity">
          <WorkspaceHeading id="person-activity" Icon={Activity} tone="mint" title={ar ? "آخر أنشطة مؤسسته" : "Dernières activités de son entreprise"} />
          <ul className="ws-lines ws-lines--list">
            {fiche.timeline.slice(0, 5).map((item) => (
              <li key={item.ref}>
                <span>{fileActivityLabel(item, locale)}</span>
                <span>{item.at ? <time dateTime={item.at}>{formatDateTimeCasablanca(item.at, locale)}</time> : null}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

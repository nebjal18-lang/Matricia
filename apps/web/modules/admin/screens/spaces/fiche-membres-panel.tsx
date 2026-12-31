import Link from "@/modules/shared/ui/intent-link";
import { Users } from "lucide-react";
import type { AdminOrganizationFiche } from "@/modules/admin/data/supervision/types";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

type Member = AdminOrganizationFiche["memberships"][number];

function memberName(member: Member, locale: Locale) {
  return member.display_name?.trim() || member.email?.trim() || (locale === "ar" ? "عضو" : "Membre");
}

function memberState(status: string, locale: Locale): readonly [label: string, tone: "mint" | "peach" | "coral" | "violet"] {
  const ar = locale === "ar";
  switch (status.toUpperCase()) {
    case "ACTIVE":
      return [ar ? "وصول نشط" : "Accès actif", "mint"];
    case "INVITED":
      return [ar ? "دعوة معلّقة" : "Invitation en attente", "peach"];
    case "SUSPENDED":
      return [ar ? "موقوف" : "Suspendu", "coral"];
    case "REVOKED":
      return [ar ? "سحب الوصول" : "Accès retiré", "coral"];
    default:
      return [ar ? "حالة غير معروفة" : "État inconnu", "violet"];
  }
}

function membershipRoleLabel(role: string, locale: Locale) {
  const key = role.toUpperCase();
  const ar = locale === "ar";
  if (key.includes("ADMIN") || key.includes("OWNER") || key.includes("OPERATOR")) {
    return ar ? "مسؤول" : "Administrateur";
  }
  if (key.includes("BUYER")) return ar ? "مشتري" : "Acheteur";
  if (key.includes("ACCOUNTING")) return ar ? "محاسبة" : "Comptabilité";
  if (key.includes("TECHNICIAN")) return ar ? "تقني" : "Technicien";
  return role;
}

/** The people of an organisation: who, with which role, and one button to open their file. */
export function FicheMembresPanel({ locale, fiche }: { locale: Locale; fiche: AdminOrganizationFiche }) {
  const ar = locale === "ar";
  const organizationId = encodeURIComponent(fiche.organization.id);
  const users = `/${locale}/administration/utilisateurs`;
  const members = fiche.memberships;
  return (
    <section className="client-card" id="membres" tabIndex={-1} aria-labelledby="fiche-members">
      <WorkspaceHeading
        id="fiche-members"
        Icon={Users}
        tone="violet"
        title={ar ? "الأشخاص" : "Personnes"}
        detail={members.length ? plural(members.length, locale, { one: "{n} personne", other: "{n} personnes" }, { one: "شخص واحد", two: "شخصان", few: "{n} أشخاص", other: "{n} شخصا" }) : ar ? "لا يوجد أحد في هذه المؤسسة بعد." : "Personne n’a encore accès à cette entreprise."}
      >
        <Link href={`${users}/inviter?organizationId=${organizationId}`} className="admin-soft-cta">
          {ar ? "دعوة شخص" : "Inviter une personne"}
        </Link>
      </WorkspaceHeading>
      {members.length ? (
        <PagedTable
          locale={locale}
          label={ar ? "الأشخاص" : "Personnes"}
          className="client-space-table"
          head={
            <thead>
              <tr>
                <th scope="col">{ar ? "الشخص" : "Personne"}</th>
                <th scope="col">{ar ? "الدور" : "Rôle"}</th>
                <th scope="col">{ar ? "الوصول" : "Accès"}</th>
                <th scope="col">
                  <span className="sr-only">{ar ? "إجراء" : "Action"}</span>
                </th>
              </tr>
            </thead>
          }
          rows={members.map((member) => {
            const name = memberName(member, locale);
            const [state, tone] = memberState(member.status, locale);
            return (
              <tr key={member.id}>
                <td>
                  <strong>{name}</strong>
                  {member.email && member.email !== name ? (
                    <small className="ws-cell-note">
                      <bdi>{member.email}</bdi>
                    </small>
                  ) : null}
                </td>
                <td>{member.roles.length ? member.roles.map((role) => membershipRoleLabel(role, locale)).join(", ") : ar ? "بدون دور" : "Aucun rôle"}</td>
                <td>
                  <span className="client-status-chip" data-tone={tone}>
                    {state}
                  </span>
                </td>
                <td>
                  <Link href={`${users}/${member.user_id}?organizationId=${organizationId}`} className="admin-soft-cta" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${name}`}>
                    {ar ? "فتح" : "Ouvrir"}
                  </Link>
                </td>
              </tr>
            );
          })}
        />
      ) : null}
    </section>
  );
}

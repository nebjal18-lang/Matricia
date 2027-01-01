import { Award,BadgeCheck,Gift,Hourglass } from "lucide-react";
import type { AdminIncentives } from "@/modules/admin/data/incentives/server-repository";
import { presentOrgName } from "@/modules/admin/data/spaces/present-space-row";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import { basisPointsLabel } from "@/modules/admin/data/spaces/technical-labels";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { TestAccounts } from "@/modules/shared/lib/test-accounts";
import { WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";
import { BadgesSection,EvaluationsSection,type BadgeEvaluation } from "./badges-section";
import { ReferenceTools } from "./reference-tools";
import { RulesSection } from "./rules-section";

const text = (value: unknown) => String(value ?? "");

export function IncentivesPanel({ locale, d, keys, testAccounts }: {
  locale: Locale; d: AdminIncentives; testAccounts?: TestAccounts | undefined;
  keys: { rule: string; policy: string; evaluate: string; refresh: string; checklist: string; decisions: Record<string, string> };
}) {
  const ar = locale === "ar", name = (row: Record<string, unknown>) => (ar ? text(row.name_ar) : text(row.name_fr));
  const organizations = selectAdminOrganizations(d.organizations, { id: (row) => text(row.id), testAccounts }).visible;
  const organizationNames = new Map(d.organizations.map((row) => [text(row.id), presentOrgName(text(row.display_name), locale)]));
  const serviceNames = new Map(d.serviceVersions.map((row) => [text(row.service_id), name(row)]));
  const badgeNames = new Map(d.policies.map((row) => [text(row.id), ar ? text(row.label_ar) : text(row.label_fr)]));
  const provider = (id: unknown) => organizationNames.get(text(id)) ?? (ar ? "مقاول من الباطن" : "Sous-traitant");
  const service = (id: unknown) => (id ? serviceNames.get(text(id)) ?? (ar ? "خدمة لم تعد منشورة" : "Service retiré du catalogue") : ar ? "كل الخدمات" : "Tous les services");
  const evaluations: BadgeEvaluation[] = d.evaluations.map((row) => {
    const last = d.decisions.filter((item) => text(item.evaluation_id) === text(row.id)).sort((a, b) => Number(b.decision_version) - Number(a.decision_version))[0];
    return {
      id: text(row.id), badge: badgeNames.get(text(row.badge_policy_id)) ?? (ar ? "شارة قديمة" : "Ancien badge"), provider: provider(row.provider_organization_id), service: service(row.service_id),
      score: Number(row.evaluated_basis_points), eligible: row.eligible === true, at: text(row.evaluated_at),
      state: last?.action === "PUBLISHED" ? "PUBLISHED" : last?.action === "REVOKED" ? "REVOKED" : "WAITING", key: keys.decisions[text(row.id)] ?? text(row.id),
    };
  });
  const count = (state: BadgeEvaluation["state"]) => evaluations.filter((item) => item.state === state).length, waiting = count("WAITING"), active = d.rules.filter((rule) => rule.status === "ACTIVE").length;
  const choices = (rows: readonly Record<string, unknown>[]) => rows.map((row) => ({ id: text(row.id), name: presentOrgName(text(row.display_name), locale) }));
  return (
    <div className="client-page">
      <WorkspaceFigures title={ar ? "الأرقام الأساسية" : "Chiffres clés"} items={[
        { id: "waiting", label: ar ? "شارات تنتظر القرار" : "Badges à décider", value: waiting, note: waiting ? undefined : ar ? "لا قرار مطلوب" : "Rien à décider", tone: "peach", Icon: Hourglass },
        { id: "published", label: ar ? "شارات منشورة" : "Badges publiés", value: count("PUBLISHED"), tone: "mint", Icon: BadgeCheck },
        { id: "badges", label: ar ? "شارات متاحة" : "Badges proposés", value: d.policies.length, tone: "violet", Icon: Award },
        { id: "rules", label: ar ? "قواعد دعوة مفعلة" : "Règles de parrainage actives", value: active, note: ar ? `من أصل ${d.rules.length}` : `sur ${d.rules.length} au total`, tone: "coral", Icon: Gift },
      ]} />
      <EvaluationsSection locale={locale} evaluations={evaluations} />
      <BadgesSection
        locale={locale} policies={d.policies} organizations={choices(organizations)} policyKey={keys.policy} evaluateKey={keys.evaluate}
        reputations={d.reputations.map((row) => ({ id: text(row.id), label: `${provider(row.provider_organization_id)} · ${service(row.service_id)} · ${basisPointsLabel(Number(row.overall_basis_points))} · ${formatDateCasablanca(text(row.calculated_at), locale)}` }))}
      />
      <RulesSection locale={locale} rules={d.rules} idempotencyKey={keys.rule} />
      <ReferenceTools
        locale={locale} refreshKey={keys.refresh} checklistKey={keys.checklist} providers={choices(organizations.filter((row) => row.kind === "PROVIDER"))}
        services={d.serviceVersions.map((row) => ({ id: text(row.service_id), name: name(row) }))} serviceVersions={d.serviceVersions.map((row) => ({ id: text(row.id), name: name(row) }))}
        scales={d.reputationPolicies.map((row) => ({ id: text(row.policy_version), name: ar ? `ساري منذ ${formatDateCasablanca(text(row.effective_from), locale)}` : `En vigueur depuis le ${formatDateCasablanca(text(row.effective_from), locale)}` }))}
      />
    </div>
  );
}

"use client";
import { actorRolesLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";

import { ProductionReference } from "./production-reference";
import { organizationRoleGates } from "@/modules/admin/data/spaces/role-preview";
import { useActionState,useState,useId,type ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { ShieldOff,UserCog, UserPlus } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { InvitationRole } from "@/app/[locale]/invitations/actions";
import { getInvitationMessages } from "@/app/[locale]/invitations/messages";
import { actorCopy } from "@/modules/admin/data/spaces/actors-copy";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { requestActorMutation,submitActorInvitation,type ActorInviteState,type AdminActionState } from "./actor-actions";

const idleInvite: ActorInviteState = { status: "idle" };
const idle: AdminActionState = { status: "idle" };

const roles: InvitationRole[] = [
  "CLIENT_OWNER", "CLIENT_ADMIN", "CLIENT_BUYER", "CLIENT_ACCOUNTING", "CLIENT_MEMBER", "CLIENT_VIEWER",
  "PROVIDER_OWNER", "PROVIDER_MANAGER", "PROVIDER_SALES", "PROVIDER_TECHNICIAN", "PROVIDER_ACCOUNTING", "PROVIDER_VIEWER",
  "FRANCHISE_OWNER", "FRANCHISE_MANAGER", "FRANCHISE_EXPERT", "FRANCHISE_PROVIDER_MANAGER", "FRANCHISE_ACCOUNTING", "FRANCHISE_VIEWER",
];

const capabilityGroups = {
  gUsers: ["seeUsers", "createUsers", "editUsers", "manageRoles", "sendInvites"],
  gOrgs: ["seeOrgs", "editOrgs", "manageMandates", "manageTerritories", "accessDocs"],
  gData: ["readData", "exportData", "sensitiveData", "financeData", "complianceData"],
  gAdmin: ["settings", "security", "auditLogs", "integrations"],
  gBiz: ["catalog", "rules", "validateJourneys", "providers"],
  gOther: ["api", "webhooks", "readOnly", "support"],
} as const;

function Field({ id, label, hint, required, span, children }: { id: string; label: string; hint?: string; required?: boolean; span?: boolean; children: ReactNode }) {
  return <WorkspaceField id={id} label={required ? `${label} *` : label} hint={hint} wide={span}>{children}</WorkspaceField>;
}

/** Roles under the kind of company they belong to: a client role never fits a provider. */
function roleOptions(locale: Locale, items: readonly InvitationRole[]) {
  const names = getInvitationMessages(locale).roles;
  const families = [["CLIENT_", locale === "ar" ? "مؤسسة عميلة" : "Entreprise cliente"], ["PROVIDER_", locale === "ar" ? "مقاول من الباطن" : "Sous-traitant"], ["FRANCHISE_", locale === "ar" ? "امتياز" : "Franchise"]] as const;
  return families.map(([prefix, label]) => {
    const inside = items.filter((role) => role.startsWith(prefix));
    return inside.length ? <optgroup key={prefix} label={label}>{inside.map((role) => <option key={role} value={role}>{names[role]}</option>)}</optgroup> : null;
  });
}

function Feedback({ state, locale, success }: { state: { status: string; reason?: string; outcome?: string }; locale: Locale; success: string }) {
  const a = actorCopy(locale);
  if (state.status === "success") return <p className="admin-banner" data-tone="ok" role="status">{success}</p>;
  if (state.status !== "error") return null;
  if (state.reason === "CONFLICT") return <p className="admin-banner" data-tone="danger" role="alert">{a.tooMany}</p>;
  return <p className="admin-banner" data-tone="danger" role="alert">{state.reason?errorReasonLabel(state.reason,locale):a.tooMany}</p>;
}

export function InviteUserForm({
  locale,
  query,
  organizations,
  eligibleIds,
  defaultOrganizationId,
  defaultRole,
  roleFamily,
  franchises = [],
  idempotencyKey,invitationExpiresAt,
}: {
  locale: Locale;
  query: string;
  organizations: Array<{ id: string; displayName: string }>;
  eligibleIds: string[];
  defaultOrganizationId?: string;
  defaultRole?: string;
  roleFamily?: "PROVIDER";
  franchises?:Array<{id:string;organizationId:string;label:string}>;
  idempotencyKey?:string;invitationExpiresAt?:string;
}) {
  const a = actorCopy(locale);
  const c = adminCopy(locale);
  const formKey=useId();
  const [state, action, pending] = useActionState(submitActorInvitation, idleInvite);
  const [organizationId, setOrganizationId] = useState(defaultOrganizationId ?? (organizations.length === 1 ? organizations[0]!.id : ""));
  const availableRoles = roleFamily ? roles.filter(role => role.startsWith(`${roleFamily}_`)) : roles;
  const [role, setRole] = useState(defaultRole && availableRoles.includes(defaultRole as InvitationRole) ? defaultRole : roleFamily === "PROVIDER" ? "PROVIDER_VIEWER" : "");
  const canInvite = eligibleIds.includes(organizationId);

  return (
    <form action={action} className="ws-form client-card" aria-labelledby="invite-title">
      <div className="ws-form__wide">
        <WorkspaceHeading id="invite-title" Icon={UserPlus} title={a.inviteInfo} detail={locale === "ar" ? "يتلقى الشخص رسالة، ثم يختار كلمة مروره بنفسه." : "La personne reçoit un e-mail, puis choisit elle-même son mot de passe."} />
      </div>
      <input type="hidden" name="locale" value={locale} /><ProductionReference locale={locale}/>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey??`admin-invite-${formKey}`} /><input type="hidden" name="invitationExpiresAt" value={invitationExpiresAt??""}/><input type="hidden" name="canInvite" value={canInvite ? "yes" : "no"} />
      <input type="hidden" name="roleCodes" value={role} />
      <input type="hidden" name="expiryDays" value="7" />
      <input type="hidden" name="perimeter" value="organization" />
      <input type="hidden" name="reason" value="Invitation utilisateur soumise depuis l’administration Matricia." />
      <Field id="invite-email" label={a.contact} required>
        <input id="invite-email" name="invitedEmail" type="email" required dir="ltr" autoComplete="off" />
      </Field>
      <Field id="invite-org" label={c.orgTitle} hint={a.pickOrgHint} required>
        <select id="invite-org" name="organizationId" required value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
          <option value="">{a.pickOrg}</option>
          {organizations.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
        </select>
      </Field>
      <Field id="invite-role" label={a.requestedRole} required>
        <select id="invite-role" name="roleCode" required value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">{a.pickRole}</option>
          {roleOptions(locale, availableRoles)}
        </select>
      </Field>
            {role.startsWith("FRANCHISE_")?<Field id="invite-franchise"label={locale==="ar"?"التفويض النشط للمؤسسة":"Mandat actif de l’organisation"}required><select id="invite-franchise"name="franchiseId"required><option value="">—</option>{franchises.filter((f)=>f.organizationId===organizationId).map((f)=><option key={f.id}value={f.id}>{f.label}</option>)}</select></Field>:null}
      <Field id="invite-lang" label={a.inviteLang} required>
        <select id="invite-lang" name="inviteLocale" defaultValue={locale}><option value="fr">Français</option><option value="ar">{locale === "ar" ? "العربية" : "Arabe"}</option></select>
      </Field>
      <Field id="invite-message" label={a.optionalMessage} span>
        <textarea id="invite-message" name="message" maxLength={500} rows={3} />
      </Field>
      <div className="ws-form__foot">
          <button type="submit" name="intent" value="INVITE_USER" className="admin-primary-cta" disabled={pending}>{pending ? "…" : roleFamily && !canInvite ? (locale === "ar" ? "إرسال طلب الدعوة للمراجعة" : "Soumettre la demande d’invitation") : a.sendInvite}</button>
        <Link href={`/${locale}/administration/utilisateurs${query}`} className="client-ghost-link">{c.cancel}</Link>
        <small>{locale === "ar" ? "تصل الدعوة عبر البريد الإلكتروني وتبقى صالحة سبعة أيام." : "L’invitation part par e-mail et reste valable sept jours."}</small>
      </div>
        <Feedback state={state} locale={locale} success={"outcome" in state ? (locale === "ar" ? "تم تسجيل الطلب؛ الدعوة قيد المراجعة المستقلة ولم تُنفّذ بعد." : "Demande enregistrée ; l’invitation reste en attente de revue indépendante et n’est pas encore exécutée.") : a.inviteSent} />
    </form>
  );
}

export function ActorIntentForm({
  locale,
  organizationId,
  resourceId,
  resourceType,
  intent,
  reason,
  label,
  tone = "ghost",
}: {
  locale: Locale;
  organizationId?: string;
  resourceId: string;
  resourceType: string;
  intent: "CHANGE_CONFIGURATION" | "RESTRICT_ENTITY" | "SUSPEND_ENTITY";
  reason: string;
  label: string;
  tone?: "ghost" | "danger" | "soft";
}) {
  const [state, action, pending] = useActionState(requestActorMutation, idle);
  return (
    <form action={action}>
      <input type="hidden" name="locale" value={locale} /><ProductionReference locale={locale}/>
      <input type="hidden" name="organizationId" value={organizationId ?? ""} />
      <input type="hidden" name="resourceId" value={resourceId} />
      <input type="hidden" name="resourceType" value={resourceType} />
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="reason" value={reason} />
      <button type="submit" className={tone === "danger" ? "admin-danger-cta" : tone === "soft" ? "admin-soft-cta" : "client-ghost-link"} disabled={pending}>{pending ? "…" : label}</button>
      {state.status === "success" ? <p role="status">{locale === "ar" ? "طلب مسجَّل." : "Demande enregistrée."}</p> : null}
      {state.status === "error" ? <p role="alert" className="admin-error">{locale === "ar" ? "تعذّر تسجيل الطلب. تحققوا من الصلاحيات وحاولوا مجدداً." : "Demande non enregistrée. Vérifiez vos habilitations puis réessayez."}</p> : null}
    </form>
  );
}

export function EditUserRolesForm({
  locale,
  query,
  userId,
  organizationId,
  organizationName,
  currentRole,
  roleAssignments = [],
  franchises = [],
}: {
  locale: Locale;
  query: string;
  userId: string;
  organizationId: string;
  organizationName: string;
  currentRole: string;
  roleAssignments?:Array<{roleCode:string;franchiseId:string|null;franchiseLabel:string|null}>;
  franchises?:Array<{id:string;label:string}>;
}) {
  const a = actorCopy(locale);
  const c = adminCopy(locale);
  const inviteMessages = getInvitationMessages(locale);
  const [state, action, pending] = useActionState(requestActorMutation, idle);
  const[source,setSource]=useState(roleAssignments.length===0&&!currentRole?"add":"0");
  const chosen=roleAssignments[Number(source)];
  const sourceRole=source==="add"?"":chosen?.roleCode??currentRole;
  const sourceFranchise=source==="add"?null:chosen?.franchiseId??null;
  const [newRole, setNewRole] = useState(currentRole);
  const elevated = /OWNER|ADMIN|MANAGER/.test(newRole) && !/OWNER|ADMIN|MANAGER/.test(sourceRole || currentRole);
  const labels: Record<string, string> = locale === "ar"
    ? {
      seeUsers: "عرض المستخدمين", createUsers: "إنشاء مستخدمين", editUsers: "تعديل المستخدمين", manageRoles: "إدارة الأدوار", sendInvites: "إرسال دعوات",
      seeOrgs: "عرض المؤسسات", editOrgs: "تعديل المعلومات", manageMandates: "إدارة التفويضات", manageTerritories: "إدارة الأقاليم", accessDocs: "الوصول إلى الوثائق",
      readData: "استشارة البيانات", exportData: "تصدير البيانات", sensitiveData: "بيانات حسّاسة", financeData: "بيانات مالية", complianceData: "بيانات امتثال",
      settings: "الوصول إلى الإعدادات", security: "إدارة الأمن", auditLogs: "سجلات التدقيق", integrations: "إدارة التكاملات",
      catalog: "إدارة الدليل", rules: "إدارة القواعد", validateJourneys: "المصادقة على المسارات", providers: "إدارة مقدمي الخدمات",
      api: "وصول API", webhooks: "إدارة الويب هوك", readOnly: "وضع القراءة فقط", support: "وصول الدعم",
    }
    : {
      seeUsers: "Voir les utilisateurs", createUsers: "Créer des utilisateurs", editUsers: "Modifier les utilisateurs", manageRoles: "Gérer les rôles et accès", sendInvites: "Envoyer des invitations",
      seeOrgs: "Voir les organisations", editOrgs: "Modifier les informations", manageMandates: "Gérer les mandats", manageTerritories: "Gérer les territoires", accessDocs: "Accéder aux documents",
      readData: "Consulter les données", exportData: "Exporter des données", sensitiveData: "Accès aux données sensibles", financeData: "Accès aux données financières", complianceData: "Accès aux données de conformité",
      settings: "Accéder aux paramètres", security: "Gérer la sécurité", auditLogs: "Consulter les journaux d’audit", integrations: "Gérer les intégrations",
      catalog: "Gérer le catalogue", rules: "Gérer les règles", validateJourneys: "Valider des parcours", providers: "Gérer les prestataires",
      api: "Accès API", webhooks: "Gérer les webhooks", readOnly: "Mode lecture seule étendu", support: "Accès support",
    };
  const groupTitles = { gUsers: a.gUsers, gOrgs: a.gOrgs, gData: a.gData, gAdmin: a.gAdmin, gBiz: a.gBiz, gOther: a.gOther };
  const roleLabel = (roles as readonly string[]).includes(currentRole) ? inviteMessages.roles[currentRole as InvitationRole] : currentRole ? actorRolesLabel([currentRole], locale) : (locale==="ar"?"لا يوجد دور مسند":"Aucun rôle attribué");
  const ar = locale === "ar";
  const gates = organizationRoleGates(newRole);
  const blocking = [
    { title: a.revokeSession, body: a.revokeSessionLead, type: "SESSION", intent: "RESTRICT_ENTITY" as const, reason: "Révocation de session demandée depuis la fiche utilisateur." },
    { title: a.suspendAccount, body: a.suspendAccountLead, type: "MEMBERSHIP", intent: "SUSPEND_ENTITY" as const, reason: "Suspension de compte demandée depuis la fiche utilisateur." },
    { title: a.removeOrg, body: a.removeOrgLead, type: "MEMBERSHIP", intent: "RESTRICT_ENTITY" as const, reason: "Retrait d’organisation demandé depuis la fiche utilisateur." },
  ];

  return (
    <div className="client-stack">
      <section className="client-card client-stack" aria-labelledby="role-change">
        <WorkspaceHeading id="role-change" Icon={UserCog} title={organizationName} detail={ar ? "يوافق شخص آخر على التغيير قبل تطبيقه." : "Une autre personne valide le changement avant qu’il s’applique."} />
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} /><ProductionReference locale={locale}/>
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="organizationId" value={organizationId} />
          <input type="hidden" name="resourceId" value={userId} />
          <input type="hidden" name="resourceType" value="MEMBERSHIP" />
          <input type="hidden" name="currentRole" value={sourceRole} />
          <input type="hidden" name="currentFranchiseId" value={sourceFranchise ?? ""} />
          <input type="hidden" name="scope" value="organization" />
          <input type="hidden" name="entities" value={organizationName} />
          <Field id="role-current" label={a.currentRole}><select id="role-current" value={source} onChange={(event)=>{setSource(event.target.value);const role=roleAssignments[Number(event.target.value)]?.roleCode;if(role)setNewRole(role);}}>{roleAssignments.length?roleAssignments.map((assignment,index)=><option key={`${assignment.roleCode}:${assignment.franchiseId}`}value={String(index)}>{actorRolesLabel([assignment.roleCode], locale)}{assignment.franchiseLabel?` · ${assignment.franchiseLabel}`:""}</option>):<option value="0">{roleLabel}</option>}<option value="add">{locale==="ar"?"إضافة دور مع الحفاظ على الأدوار الحالية":"Ajouter un rôle en conservant les rôles actuels"}</option></select></Field>
          <Field id="role-new" label={a.newRole} required>
            <select id="role-new" name="newRole" required value={newRole} onChange={(event) => setNewRole(event.target.value)}>
              <option value="">{a.pickRole}</option>
              {roleOptions(locale, roles)}
            </select>
          </Field>
          {newRole.startsWith("FRANCHISE_")?<Field id="role-franchise"label={locale==="ar"?"التفويض النشط للمؤسسة":"Mandat actif de l’organisation"}required><select key={`${source}:${newRole}`}id="role-franchise"name="franchiseId"required defaultValue={sourceFranchise??""}><option value="">—</option>{franchises.map((franchise)=><option key={franchise.id}value={franchise.id}>{franchise.label}</option>)}</select></Field>:null}
          {gates.length ? (
            <div className="ws-field" data-span="full">
              <strong>{ar ? "ما يتيحه هذا الدور" : "Ce que ce rôle permet"}</strong>
              <ul className="ws-checklist">{organizationRoleGates(newRole).map((gate) => <li key={gate}>{({TENANT_MEMBERSHIP_READ:locale === "ar" ? "قراءة عضوية المؤسسة" : "Voir les données de l’entreprise",CLIENT_REQUEST_MANAGE:locale === "ar" ? "إدارة طلبات العميل" : "Créer et suivre les demandes",PROVIDER_RFQ_RESPOND:locale === "ar" ? "الرد على استشارات مقدم الخدمة" : "Répondre aux consultations",ORGANIZATION_INVITE:locale === "ar" ? "دعوة أعضاء المؤسسة" : "Inviter des collègues",CLIENT_DOCUMENT_REUSE_AAL2:locale === "ar" ? "إعادة استخدام وثائق العميل بمصادقة ثنائية" : "Réutiliser les documents (code de sécurité demandé)"} as Record<string,string>)[gate]}</li>)}</ul>
            </div>
          ) : null}
          {elevated ? <p className="client-access-note" data-tone="warn">{a.elevationLead}</p> : null}
          <Field id="role-reason" label={a.changeReason} span required>
            <textarea id="role-reason" name="reason" required minLength={10} maxLength={500} rows={3} />
          </Field>
          <details className="ws-more" data-span="full">
            <summary>{ar ? "طلب صلاحية إضافية" : "Demander un droit en plus"}</summary>
            <p>{ar ? "لا تُمنح هذه الصلاحيات تلقائياً: تُفحص في " : "Ces droits ne sont pas donnés automatiquement : ils sont examinés dans "}<Link className="client-text-link" href={`/${locale}/administration/revues-capacites`}>{ar ? "طلبات الصلاحيات" : "les demandes de droits"}</Link>.</p>
            <div className="admin-perm-grid">
              {(Object.keys(capabilityGroups) as Array<keyof typeof capabilityGroups>).map((group) => (
                <fieldset key={group}>
                  <legend>{groupTitles[group]}</legend>
                  {capabilityGroups[group].map((cap) => <label key={cap} className="ws-check"><input type="checkbox" name="capabilities" value={cap} /><span>{labels[cap]}</span></label>)}
                </fieldset>
              ))}
            </div>
          </details>
          <div className="ws-form__foot">
            <button type="submit" name="intent" value="CHANGE_CONFIGURATION" className="admin-primary-cta" disabled={pending}>{pending ? "…" : a.submitChange}</button>
            <Link href={`/${locale}/administration/utilisateurs/${userId}${query}`} className="client-ghost-link">{c.cancel}</Link>
          </div>
          <Feedback state={state} locale={locale} success={ar ? "طلب التعديل مسجَّل للمصادقة." : "Changement envoyé à la validation."} />
        </form>
      </section>
      <WorkspaceDisclosure id="block-access" Icon={ShieldOff} tone="coral" title={a.revokeBlock} detail={ar ? "لا يُحذف أي حساب نهائياً." : "Aucun compte n’est supprimé définitivement."}>
        <ul className="ws-cards">
          {blocking.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <ActorIntentForm locale={locale} organizationId={organizationId} resourceId={userId} resourceType={item.type} intent={item.intent} reason={item.reason} label={item.title} tone="soft" />
            </li>
          ))}
        </ul>
      </WorkspaceDisclosure>
    </div>
  );
}

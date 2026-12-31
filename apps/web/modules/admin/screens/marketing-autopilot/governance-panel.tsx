"use client";

import { useActionState } from "react";
import { FileSignature,OctagonX,Share2,ShieldCheck } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import type { MarketingGovernance } from "@/modules/shared/lib/marketing-autopilot/governance-repository";
import type { MarketingDashboard } from "@/modules/shared/lib/marketing-autopilot/model";
import { recordBrandAuthorization,recordConnectionSecurity,setKillSwitch,type MarketingActionState } from "./actions";

const idle: MarketingActionState = { status: "idle" };
const control = "min-h-11 rounded-md border bg-background px-3";
function Hidden({ locale, keyValue }: { locale: "fr" | "ar"; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
function Feedback({ state, ar }: { state: MarketingActionState; ar: boolean }) {
  return (
    <p aria-live="polite" role={state.status === "error" ? "alert" : "status"}>
      {state.status === "success"
        ? ar
          ? "تم التسجيل."
          : "Décision enregistrée."
        : state.status === "error"
          ? ar
            ? "تعذر تنفيذ القرار. تحقق من الحقول والصلاحيات."
            : "Décision non exécutée. Vérifiez les champs et les droits."
          : ""}
    </p>
  );
}

export function GovernancePanel({ dashboard, data, locale, keys }: { dashboard: MarketingDashboard; data: MarketingGovernance; locale: "fr" | "ar"; keys: Record<string, string> }) {
  const ar = locale === "ar";
  const noOrganizations = dashboard.organizations.length === 0;
  const activeStops = data.killSwitches.filter((value) => value.enabled).length;
  const noConnections = dashboard.connections.length === 0;
  const [authorizationState, authorizationAction, authorizationPending] = useActionState(recordBrandAuthorization, idle);
  const [securityState, securityAction, securityPending] = useActionState(recordConnectionSecurity, idle);
  const [stopState, stopAction, stopPending] = useActionState(setKillSwitch, idle);
  return (
    <section id="gouvernance" aria-labelledby="marketing-governance" className="client-card scroll-mt-24">
      <WorkspaceHeading
        id="marketing-governance"
        Icon={ShieldCheck}
        tone="mint"
        title={ar ? "تفويضات وأمان النشر" : "Autorisations et sécurité des publications"}
        detail={ar ? "من يمكنه النشر، وبأي حساب، وكيف يتوقف كل شيء." : "Qui peut publier, avec quel compte, et comment tout arrêter."}
      />
      <WorkspaceDisclosure
        Icon={OctagonX}
        tone="coral"
        title={ar ? "إيقاف طارئ للنشر" : "Arrêt d’urgence des publications"}
        detail={
          activeStops
            ? ar
              ? `عمليات إيقاف نشطة: ${activeStops}.`
              : `${activeStops} arrêt(s) en cours.`
            : ar
              ? "لا إيقاف حالياً: النشر مسموح."
              : "Aucun arrêt en cours : les publications sont permises."
        }
      >
        <form action={stopAction} className="grid">
          <Hidden locale={locale} keyValue={keys.killSwitch} />
          <label>
            <span>{ar ? "المؤسسة" : "Organisation"}</span>
            <select aria-label={ar ? "المؤسسة" : "Organisation"} name="organizationId" className={control}>
              <option value="">{ar ? "كل المنصة" : "Toute la plateforme"}</option>
              {dashboard.organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{ar ? "النطاق" : "Portée"}</span>
            <select aria-label={ar ? "النطاق" : "Portée"} name="scope" className={control}>
              <option value="GLOBAL">{ar ? "كل مزودي النشر" : "Tous les fournisseurs"}</option>
              <option value="PROVIDER">{ar ? "مزود واحد" : "Un fournisseur"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "مزود النشر عند اختيار مزود واحد" : "Fournisseur si la portée est limitée"}</span>
            <select aria-label={ar ? "مزود النشر عند اختيار مزود واحد" : "Fournisseur si la portée est limitée"} name="provider" className={control}>
              <option value="">{ar ? "غير محدد" : "Non applicable"}</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="META">Meta</option>
            </select>
          </label>
          <label>
            <span>{ar ? "القرار" : "Décision"}</span>
            <select aria-label={ar ? "القرار" : "Décision"} name="enabled" className={control}>
              <option value="yes">{ar ? "إيقاف النشر" : "Suspendre les publications"}</option>
              <option value="no">{ar ? "استئناف النشر" : "Autoriser la reprise"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "مصدر القرار" : "Source de la décision"}</span>
            <select aria-label={ar ? "مصدر القرار" : "Source de la décision"} name="decisionSource" className={control}>
              <option value="SECURITY_INCIDENT">{ar ? "حادث أمني" : "Incident de sécurité"}</option>
              <option value="COMPLIANCE_DECISION">{ar ? "قرار امتثال" : "Décision de conformité"}</option>
              <option value="OPERATIONAL_SAFETY">{ar ? "حماية تشغيلية" : "Protection opérationnelle"}</option>
              <option value="RESUME_APPROVED">{ar ? "استئناف معتمد" : "Reprise approuvée"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "سبب مفصل" : "Motif détaillé"}</span>
            <Input aria-label={ar ? "سبب مفصل" : "Motif détaillé"} name="reason" minLength={3} maxLength={1000} required />
          </label>
          <Button disabled={stopPending}>{ar ? "تطبيق القرار" : "Appliquer la décision"}</Button>
          <Feedback state={stopState} ar={ar} />
        </form>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure
        Icon={FileSignature}
        title={ar ? "تفويض العلامة" : "Autorisation de marque"}
        detail={ar ? `التفويضات المسجلة: ${data.authorizations.length}.` : `${data.authorizations.length} autorisation(s) enregistrée(s).`}
      >
        <form action={authorizationAction} className="grid">
          <Hidden locale={locale} keyValue={keys.brandAuthorization} />
          {noOrganizations ? <p className="text-sm text-muted-foreground">{ar ? "لا مؤسسة متاحة." : "Aucune organisation disponible."}</p> : null}
          <label>
            <span>{ar ? "المؤسسة" : "Organisation"}</span>
            <select aria-label={ar ? "المؤسسة" : "Organisation"} name="organizationId" className={control} disabled={noOrganizations} required={!noOrganizations}>
              {dashboard.organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{ar ? "القرار" : "Décision"}</span>
            <select aria-label={ar ? "القرار" : "Décision"} name="decision" className={control}>
              <option value="GRANTED">{ar ? "منح التفويض" : "Accorder"}</option>
              <option value="WITHDRAWN">{ar ? "سحب التفويض" : "Retirer"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "نطاق التفويض" : "Portée de l’autorisation"}</span>
            <select aria-label={ar ? "نطاق التفويض" : "Portée de l’autorisation"} name="authorizationScope" className={control}>
              <option value="CONTENT_ONLY">{ar ? "إنشاء المحتوى فقط" : "Création de contenu uniquement"}</option>
              <option value="CONTENT_AND_SOCIAL">{ar ? "المحتوى والنشر الاجتماعي" : "Contenu et publication sociale"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "مصدر التفويض" : "Source de l’autorisation"}</span>
            <select aria-label={ar ? "مصدر التفويض" : "Source de l’autorisation"} name="authorizationSource" className={control}>
              <option value="SIGNED_MANDATE">{ar ? "تفويض موقع" : "Mandat signé"}</option>
              <option value="BOARD_DECISION">{ar ? "قرار إداري" : "Décision de gouvernance"}</option>
              <option value="AUTHORIZED_EMAIL">{ar ? "بريد من مسؤول مخول" : "Courriel d’un responsable autorisé"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "سبب القرار" : "Motif de l’autorisation"}</span>
            <Input aria-label={ar ? "سبب القرار" : "Motif de l’autorisation"} name="authorizationReason" minLength={3} maxLength={500} required />
          </label>
          <label>
            <span>{ar ? "بداية الصلاحية" : "Début de validité"}</span>
            <Input aria-label={ar ? "بداية الصلاحية" : "Début de validité"} name="effectiveFrom" type="datetime-local" required />
          </label>
          <label>
            <span>{ar ? "نهاية الصلاحية" : "Fin de validité"}</span>
            <Input aria-label={ar ? "نهاية الصلاحية" : "Fin de validité"} name="effectiveUntil" type="datetime-local" />
          </label>
          <Button disabled={authorizationPending || noOrganizations}>{ar ? "تسجيل القرار" : "Enregistrer la décision"}</Button>
          <Feedback state={authorizationState} ar={ar} />
        </form>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure
        id="connexions"
        Icon={Share2}
        tone="peach"
        title={ar ? "حالة الاتصال الاجتماعي" : "État de la connexion sociale"}
        detail={
          noConnections
            ? ar
              ? "لا اتصال اجتماعي متاح."
              : "Aucun compte social relié."
            : ar
              ? `الحسابات المرتبطة: ${dashboard.connections.length}.`
              : `${dashboard.connections.length} compte(s) relié(s).`
        }
      >
        <form action={securityAction} className="grid">
          <p className="text-sm text-muted-foreground">{ar ? "لا تكتبوا أي كلمة سر هنا." : "N’écrivez aucun mot de passe ici."}</p>
          <Hidden locale={locale} keyValue={keys.connectionSecurity} />
          {noConnections ? <p className="text-sm text-muted-foreground">{ar ? "لا اتصال اجتماعي متاح." : "Aucune connexion sociale disponible."}</p> : null}
          <label>
            <span>{ar ? "الاتصال" : "Connexion"}</span>
            <select aria-label={ar ? "الاتصال" : "Connexion"} name="connectionId" className={control} disabled={noConnections} required={!noConnections}>
              {dashboard.connections.map((connection) => (
                <option key={connection.id} value={connection.id}>
                  {connection.provider}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{ar ? "الحالة" : "Statut"}</span>
            <select aria-label={ar ? "الحالة" : "Statut"} name="status" className={control}>
              <option value="ACTIVE">{ar ? "نشط ومصرح" : "Active et autorisée"}</option>
              <option value="ROTATION_REQUIRED">{ar ? "تجديد الاعتماد مطلوب" : "Renouvellement requis"}</option>
              <option value="REVOKED">{ar ? "ملغاة" : "Révoquée"}</option>
            </select>
          </label>
          <label>
            <span>{ar ? "سبب تغيير الحالة" : "Motif du changement d’état"}</span>
            <Input aria-label={ar ? "سبب تغيير الحالة" : "Motif du changement d’état"} name="securityReason" minLength={3} maxLength={500} required />
          </label>
          <label>
            <span>{ar ? "انتهاء الاعتماد" : "Expiration de l’autorisation"}</span>
            <Input aria-label={ar ? "انتهاء الاعتماد" : "Expiration de l’autorisation"} name="expiresAt" type="datetime-local" />
          </label>
          <Button disabled={securityPending || noConnections}>{ar ? "تسجيل الحالة" : "Enregistrer l’état"}</Button>
          <Feedback state={securityState} ar={ar} />
        </form>
      </WorkspaceDisclosure>
    </section>
  );
}

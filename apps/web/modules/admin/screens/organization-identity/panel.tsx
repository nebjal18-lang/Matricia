"use client";
import { useActionState } from "react";
import { IdCard } from "lucide-react";
import type { AdminActionState } from "@/modules/admin/screens/command-center/actions";
import { ProductionReference } from "@/modules/admin/screens/spaces/production-reference";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { requestCanonicalIdentityRevision } from "./actions";
import type { OrganizationIdentityContext } from "./model";

/** Legal and tax identity: changed apart from the contact details, because it sends the company back to verification. */
export function CanonicalOrganizationIdentityPanel({ locale, data, requestKey }: { locale: Locale; data: OrganizationIdentityContext; requestKey: string }) {
  const [state, action, pending] = useActionState(requestCanonicalIdentityRevision, { status: "idle" } as AdminActionState);
  const t = (fr: string, arabic: string) => (locale === "ar" ? arabic : fr);
  const { snapshot } = data;
  const profile = snapshot.client_case?.legal_profile, address = profile?.registered_address;
  return (
    <WorkspaceDisclosure
      Icon={IdCard}
      tone="peach"
      open={state.status !== "idle" || undefined}
      title={t("Modifier l’identité juridique", "تعديل الهوية القانونية")}
      detail={t("Raison sociale, ICE, IF, RC et adresse légale. L’entreprise repasse en vérification.", "الاسم القانوني وICE وIF وRC والعنوان القانوني. تعود المؤسسة إلى مرحلة التحقق.")}
    >
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="organizationId" value={snapshot.organization.id} />
        <input type="hidden" name="identityHash" value={data.identity_hash} />
        <input type="hidden" name="rowVersion" value={snapshot.organization.row_version} />
        <input type="hidden" name="idempotencyKey" value={requestKey} />
        <p className="client-access-note ws-form__wide">
          {t(
            "Deux autres personnes de l’administration valident. L’entreprise ne peut plus lancer de nouvelle opération jusqu’à la fin de la vérification. Ses contrats et factures passés ne changent pas.",
            "يصادق شخصان آخران من الإدارة. لا تستطيع المؤسسة إطلاق عمليات جديدة حتى انتهاء التحقق. ولا تتغير عقودها وفواتيرها السابقة.",
          )}
        </p>
        <WorkspaceField id="identity-legal-name" label={t("Raison sociale", "الاسم القانوني")}>
          <input id="identity-legal-name" name="legalName" required minLength={2} maxLength={240} defaultValue={snapshot.organization.legal_name} />
        </WorkspaceField>
        <WorkspaceField id="identity-country" label={t("Pays", "البلد")} hint={t("Deux lettres : MA pour le Maroc.", "حرفان: MA للمغرب.")}>
          <input id="identity-country" name="country" required pattern="[A-Za-z]{2}" maxLength={2} defaultValue={snapshot.organization.country_code} aria-describedby="identity-country-hint" dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id="identity-ice" label="ICE" hint={t("15 chiffres.", "15 رقماً.")}>
          <input id="identity-ice" name="ice" required pattern="[0-9]{15}" inputMode="numeric" defaultValue={snapshot.identifiers.ICE ?? ""} aria-describedby="identity-ice-hint" dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id="identity-if" label={t("Identifiant fiscal (IF)", "المعرّف الضريبي (IF)")}>
          <input id="identity-if" name="ifNumber" required pattern="[0-9]{6,20}" inputMode="numeric" defaultValue={snapshot.identifiers.IF ?? ""} dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id="identity-rc" label={t("Registre du commerce (RC)", "السجل التجاري (RC)")}>
          <input id="identity-rc" name="rcNumber" required minLength={profile ? 3 : 2} maxLength={profile ? 32 : 80} defaultValue={snapshot.identifiers.RC ?? ""} dir="ltr" />
        </WorkspaceField>
        {profile ? (
          <>
            <WorkspaceField id="identity-form" label={t("Forme juridique", "الشكل القانوني")}>
              <input id="identity-form" name="verifiedLegalForm" required minLength={2} maxLength={120} defaultValue={profile.legal_form ?? ""} />
            </WorkspaceField>
            <WorkspaceField id="identity-address" label={t("Adresse légale", "العنوان القانوني")} wide>
              <input id="identity-address" name="registeredAddress" required minLength={3} maxLength={300} defaultValue={String(address?.line1 ?? "")} />
            </WorkspaceField>
            <WorkspaceField id="identity-address-2" label={t("Complément d’adresse", "تكملة العنوان")} wide>
              <input id="identity-address-2" name="registeredAddressLine2" maxLength={300} defaultValue={String(address?.line2 ?? "")} />
            </WorkspaceField>
            <WorkspaceField id="identity-city" label={t("Ville", "المدينة")}>
              <input id="identity-city" name="registeredCity" required minLength={2} maxLength={120} defaultValue={profile.registered_city ?? ""} />
            </WorkspaceField>
            <WorkspaceField id="identity-zip" label={t("Code postal", "الرمز البريدي")}>
              <input id="identity-zip" name="registeredPostalCode" maxLength={30} defaultValue={String(address?.postal_code ?? "")} dir="ltr" />
            </WorkspaceField>
          </>
        ) : (
          <p className="client-access-note ws-form__wide">
            {t("L’adresse légale et la forme juridique seront saisies par l’entreprise elle-même, dans son dossier.", "تُدخل المؤسسة بنفسها العنوان القانوني والشكل القانوني في ملفها.")}
          </p>
        )}
        <WorkspaceField id="identity-reason" label={t("Motif du changement", "سبب التغيير")} hint={t("10 caractères minimum. Citez le justificatif reçu.", "10 أحرف على الأقل. اذكروا الوثيقة المستلمة.")} wide>
          <textarea id="identity-reason" name="reason" required minLength={10} maxLength={2000} aria-describedby="identity-reason-hint" />
        </WorkspaceField>
        <ProductionReference locale={locale} />
        <label className="ws-check ws-form__wide">
          <input type="checkbox" name="identityConfirmed" required />
          <span>{t("J’ai relu cette identité et je demande sa vérification.", "راجعت هذه الهوية وأطلب التحقق منها.")}</span>
        </label>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>
            {pending ? t("Envoi…", "جار الإرسال…") : t("Envoyer pour validation", "إرسال للمصادقة")}
          </button>
        </div>
        {state.status === "success" ? (
          <p role="status" className="ws-form__status">{t("Demande envoyée. Elle attend deux validations.", "أُرسل الطلب. ينتظر مصادقتين.")}</p>
        ) : state.status === "error" ? (
          <p role="alert" className="ws-form__status">{errorReasonLabel(state.reason, locale)}</p>
        ) : null}
      </form>
    </WorkspaceDisclosure>
  );
}

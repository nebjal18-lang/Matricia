"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { SignatureSetup, SignatureSetupState, SignatureSide } from "@/modules/shared/lib/signature-setup/model";
import { FileSignature, PenLine, Send, ShieldCheck, Users } from "lucide-react";
import { WorkspaceEmpty, WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { addContractSigner, recordSignerAuthority, startContractSignature } from "./actions";

const idle: SignatureSetupState = { status: "idle" };
const copy = {
  fr: {
    notConfigured: "La signature électronique n’est pas encore activée. Contactez Matricia.",
    notDraft: "Ce contrat n’est plus en préparation.",
    documentStep: "1. Document à signer",
    documentLead: "Créez le dossier de signature : le PDF de la version en cours est figé et joint.",
    start: "Créer le dossier de signature",
    waitingClient: "Le client n’a pas encore créé le dossier de signature.",
    ready: "Dossier de signature créé.",
    signerStep: "2. Signataires",
    signerLead: "Un signataire par partie. Le choix est définitif pour ce dossier.",
    CLIENT: "Client",
    PROVIDER: "Sous-traitant",
    choose: "Choisir un responsable",
    add: "Ajouter ce signataire",
    none: "Aucun responsable avec une adresse confirmée.",
    missing: "Signataire pas encore désigné.",
    authorityStep: "3. Pouvoir de signature",
    authorized: "Pouvoir enregistré",
    awaiting: "Pouvoir à fournir par cette partie",
    authorityType: "Nature du pouvoir",
    LEGAL_REPRESENTATIVE: "Représentant légal",
    MANDATE: "Mandat",
    DELEGATION: "Délégation",
    from: "Valable du",
    until: "Valable jusqu’au",
    evidence: "Justificatif (PDF, 10 Mo maximum)",
    record: "Enregistrer le pouvoir",
    submitStep: "4. Envoi",
    submitLead: "Les deux pouvoirs sont enregistrés. Envoyez le contrat à la signature depuis la page Contrats.",
    submitWait: "Le client pourra envoyer le contrat quand les deux pouvoirs seront enregistrés.",
    submit: "Envoyer à la signature",
    sent: "Le contrat est dans le circuit de signature.",
    follow: "Préparer ma signature",
    pending: "Traitement…",
    errors: {
      VALIDATION: "Vérifiez les champs et les dates.",
      UNAUTHENTICATED: "Reconnectez-vous.",
      MFA_REQUIRED: "Confirmez d’abord votre code de sécurité, puis recommencez.",
      FORBIDDEN: "Vous n’avez pas le droit d’effectuer cette action. Vérifiez votre rôle et votre code de sécurité.",
      NOT_CONFIGURED: "La signature électronique n’est pas configurée.",
      DOCUMENT: "Le document du contrat n’a pas pu être préparé. Vérifiez que les identités des deux parties sont complètes.",
      FILE: "Joignez un fichier PDF de 10 Mo maximum.",
      CONFLICT: "Le dossier a changé. Rechargez la page.",
      FAILED: "L’action a échoué. Réessayez.",
    },
  },
  ar: {
    notConfigured: "التوقيع الإلكتروني غير مفعل بعد. اتصلوا بماتريسيا.",
    notDraft: "لم يعد هذا العقد في مرحلة الإعداد.",
    documentStep: "1. الوثيقة المراد توقيعها",
    documentLead: "أنشئوا ملف التوقيع: يثبت ملف PDF للنسخة الحالية ويرفق به.",
    start: "إنشاء ملف التوقيع",
    waitingClient: "لم ينشئ العميل ملف التوقيع بعد.",
    ready: "تم إنشاء ملف التوقيع.",
    signerStep: "2. الموقعون",
    signerLead: "موقع واحد لكل طرف. الاختيار نهائي في هذا الملف.",
    CLIENT: "العميل",
    PROVIDER: "مقدم الخدمة",
    choose: "اختاروا مسؤولا",
    add: "إضافة هذا الموقع",
    none: "لا يوجد مسؤول بعنوان مؤكد.",
    missing: "لم يعين الموقع بعد.",
    authorityStep: "3. صلاحية التوقيع",
    authorized: "تم تسجيل الصلاحية",
    awaiting: "على هذا الطرف تقديم الصلاحية",
    authorityType: "نوع الصلاحية",
    LEGAL_REPRESENTATIVE: "الممثل القانوني",
    MANDATE: "وكالة",
    DELEGATION: "تفويض",
    from: "صالحة من",
    until: "صالحة إلى",
    evidence: "وثيقة الإثبات (PDF، بحد أقصى 10 ميغابايت)",
    record: "تسجيل الصلاحية",
    submitStep: "4. الإرسال",
    submitLead: "تم تسجيل الصلاحيتين. أرسلوا العقد إلى التوقيع من صفحة العقود.",
    submitWait: "يمكن للعميل إرسال العقد بعد تسجيل الصلاحيتين.",
    submit: "الإرسال إلى التوقيع",
    sent: "العقد في مسار التوقيع.",
    follow: "إعداد توقيعي",
    pending: "جار المعالجة…",
    errors: {
      VALIDATION: "تحققوا من الحقول والتواريخ.",
      UNAUTHENTICATED: "أعيدوا تسجيل الدخول.",
      MFA_REQUIRED: "يتطلب هذا الإجراء المصادقة المعززة (العامل الثاني).",
      FORBIDDEN: "لا تملكون صلاحية هذا الإجراء. تحققوا من دوركم ومن العامل الثاني.",
      NOT_CONFIGURED: "التوقيع الإلكتروني غير مهيأ.",
      DOCUMENT: "تعذر إعداد وثيقة العقد. تحققوا من اكتمال هوية الطرفين.",
      FILE: "أرفقوا ملف PDF لا يتجاوز 10 ميغابايت.",
      CONFLICT: "تغير الملف. أعيدوا تحميل الصفحة.",
      FAILED: "فشل الإجراء. أعيدوا المحاولة.",
    },
  },
} as const;

type Copy = (typeof copy)[Locale];
type Action = (state: SignatureSetupState, form: FormData) => Promise<SignatureSetupState>;

function ActionForm({ action, locale, contractId, label, children }: { action: Action; locale: Locale; contractId: string; label: string; children?: React.ReactNode }) {
  const [state, submit, pending] = useActionState(action, idle);
  const text: Copy = copy[locale];
  return (
    <form action={submit} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="contractId" value={contractId} />
      {children}
      <div className="ws-form__foot"><button disabled={pending} className="client-cta">{pending ? text.pending : label}</button></div>
      {state.status === "error" ? <p role="alert">{text.errors[state.reason]}</p> : null}
    </form>
  );
}

export function SignatureSetupPanel({ setup, locale }: { setup: SignatureSetup; locale: Locale }) {
  const text: Copy = copy[locale];
  const sides: SignatureSide[] = ["CLIENT", "PROVIDER"];
  const draft = setup.contractStatus === "DRAFT" && (!setup.envelope || setup.envelope.status === "DRAFT");
  const complete = setup.signers.length === 2 && setup.signers.every((signer) => signer.authorized);
  if (!draft) {
    return setup.envelope && setup.envelope.status !== "DRAFT"
      ? <WorkspaceEmpty Icon={PenLine} title={text.sent}><Link className="client-cta" href={`/${locale}/signatures/${setup.envelope.id}/preparation`}>{text.follow}</Link></WorkspaceEmpty>
      : <WorkspaceEmpty Icon={FileSignature} title={text.notDraft} />;
  }
  if (!setup.policy) return <WorkspaceEmpty Icon={FileSignature} title={text.notConfigured} />;
  return (
    <>
      <section className="client-card" aria-labelledby="signature-document">
        <WorkspaceHeading id="signature-document" Icon={FileSignature} title={text.documentStep} detail={setup.envelope ? text.ready : setup.side === "CLIENT" ? text.documentLead : text.waitingClient} />
        {!setup.envelope && setup.side === "CLIENT" ? <ActionForm action={startContractSignature} locale={locale} contractId={setup.contractId} label={text.start} /> : null}
      </section>
      {setup.envelope ? (
        <section className="client-card" aria-labelledby="signature-signers">
          <WorkspaceHeading id="signature-signers" Icon={Users} tone="peach" title={text.signerStep} detail={text.signerLead} />
          <div className="ws-cards">
            {sides.map((side) => {
              const signer = setup.signers.find((item) => item.side === side);
              const candidates = setup.candidates.filter((item) => item.side === side);
              return (
                <article key={side} className="client-card">
                  <h3>{text[side]}</h3>
                  {signer ? <p><bdi>{signer.name}</bdi></p> : setup.side !== "CLIENT" ? <p>{text.missing}</p> : candidates.length === 0 ? <p>{text.none}</p> : (
                    <ActionForm action={addContractSigner} locale={locale} contractId={setup.contractId} label={text.add}>
                      <input type="hidden" name="side" value={side} />
                      <WorkspaceField id={`signer-${side}`} label={text.choose} wide>
                        <select id={`signer-${side}`} name="signerUserId" required defaultValue="">
                          <option value="" disabled>{text.choose}</option>
                          {candidates.map((candidate) => <option key={candidate.userId} value={candidate.userId}>{candidate.name}</option>)}
                        </select>
                      </WorkspaceField>
                    </ActionForm>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
      {setup.signers.length > 0 ? (
        <section className="client-card" aria-labelledby="signature-authority">
          <WorkspaceHeading id="signature-authority" Icon={ShieldCheck} tone="mint" title={text.authorityStep} />
          <div className="client-stack">
            {setup.signers.map((signer) => (
              <article key={signer.id} className="ws-panel">
                <h3>{text[signer.side]} · <bdi>{signer.name}</bdi></h3>
                {signer.authorized ? <p role="status"><span className="client-status-chip" data-tone="mint">{text.authorized}</span></p> : signer.side !== setup.side ? <p>{text.awaiting}</p> : (
                  <ActionForm action={recordSignerAuthority} locale={locale} contractId={setup.contractId} label={text.record}>
                    <input type="hidden" name="signerId" value={signer.id} />
                    <WorkspaceField id={`authority-${signer.id}`} label={text.authorityType}>
                      <select id={`authority-${signer.id}`} name="authorityType">{(["LEGAL_REPRESENTATIVE", "MANDATE", "DELEGATION"] as const).map((type) => <option key={type} value={type}>{text[type]}</option>)}</select>
                    </WorkspaceField>
                    <WorkspaceField id={`from-${signer.id}`} label={text.from}><input id={`from-${signer.id}`} type="date" name="validFrom" required /></WorkspaceField>
                    <WorkspaceField id={`until-${signer.id}`} label={text.until}><input id={`until-${signer.id}`} type="date" name="validUntil" required /></WorkspaceField>
                    <WorkspaceField id={`evidence-${signer.id}`} label={text.evidence}><input id={`evidence-${signer.id}`} type="file" name="evidence" accept="application/pdf" required /></WorkspaceField>
                  </ActionForm>
                )}
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {setup.signers.length > 0 ? (
        <section className="client-card" aria-labelledby="signature-submit">
          <WorkspaceHeading id="signature-submit" Icon={Send} tone="coral" title={text.submitStep} detail={complete && setup.side === "CLIENT" ? text.submitLead : text.submitWait}>
            {complete && setup.side === "CLIENT" ? <Link className="client-cta" href={`/${locale}/client/contrats#contrat-${setup.contractId}`}>{text.submit}</Link> : null}
          </WorkspaceHeading>
        </section>
      ) : null}
    </>
  );
}

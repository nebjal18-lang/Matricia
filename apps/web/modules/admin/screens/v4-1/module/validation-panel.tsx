"use client";
import { ChooseDecisionOption } from "@/modules/shared/ui/choose-decision-option";
import { useActionState,useId,useState } from "react";
import { FileCheck2,FilePlus2,FileText } from "lucide-react";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { externalValidationKinds,type AdminV41Module,type ExternalValidationDashboard,type ExternalValidationKind } from "@/modules/admin/data/v41/model";
import { decideExternalValidation,submitExternalValidation,type ValidationActionState } from "./actions";
const idle: ValidationActionState = { status: "idle" };
/** The rule under which a proof is judged; it changes with a new version of the procedure, not with the reviewer. */
const RULE_VERSION = "V4.1-EXTERNAL-1";
const environments = { fr: { DEVELOPMENT: "Développement", STAGING: "Site d’essai", PRODUCTION: "Site en ligne" }, ar: { DEVELOPMENT: "التطوير", STAGING: "موقع التجربة", PRODUCTION: "الموقع المباشر" } } as const;
const kindFr: Record<ExternalValidationKind, string> = {
  CNDP_PROCESSING_DECLARATION: "Déclaration des données à la CNDP",
  CNDP_TRANSFER_AUTHORIZATION: "Accord de la CNDP pour l’étranger",
  SIGNATURE_PROVIDER_CERTIFICATION: "Certificat de la signature électronique",
  CATALOG_ARABIC_REVIEW: "Relecture arabe du catalogue",
  CATALOG_EXPERT_REVIEW: "Relecture du catalogue par un expert",
  CATALOG_OPPORTUNITY_MAPPING: "Liens entre questions et services",
  RESTORE_TEST_EVIDENCE: "Essai de remise en route",
  SECURITY_PENETRATION_EVIDENCE: "Essai de piratage",
  PRODUCTION_AUTHORIZATION: "Accord de mise en ligne",
};
const kindAr: Record<ExternalValidationKind, string> = {
  CNDP_PROCESSING_DECLARATION: "تصريح CNDP للمعالجة",
  CNDP_TRANSFER_AUTHORIZATION: "ترخيص CNDP للتحويلات",
  SIGNATURE_PROVIDER_CERTIFICATION: "اعتماد التوقيع",
  CATALOG_ARABIC_REVIEW: "مراجعة الكتالوج بالعربية",
  CATALOG_EXPERT_REVIEW: "مراجعة خبير للكتالوج",
  CATALOG_OPPORTUNITY_MAPPING: "روابط فرص الكتالوج",
  RESTORE_TEST_EVIDENCE: "اختبار الاستعادة",
  SECURITY_PENETRATION_EVIDENCE: "اختبار الاختراق",
  PRODUCTION_AUTHORIZATION: "تفويض الإنتاج",
};
const copy = {
  fr: {
    title: "Preuves officielles",
    intro: "Les documents demandés avant l’ouverture au public. N’écrivez aucun mot de passe.",
    add: "Ajouter une preuve",
    addLead: "Un document, qui l’a délivré et ce qu’il couvre.",
    missing: "Manquante",
    queue: "Preuves reçues",
    empty: "Aucune preuve reçue.",
    four: "Une autre personne que l’auteur valide chaque preuve. Rien n’est mis en ligne automatiquement.",
    kind: "Type",
    env: "Pour quel site",
    ref: "Référence officielle",
    name: "Titre du document",
    issuer: "Délivré par",
    issued: "Date du document",
    expires: "Valable jusqu’au (facultatif)",
    storage: "Où est rangé l’original",
    hash: "Le document (il reste sur votre ordinateur)",
    scope: "Ce que le document couvre",
    notes: "Remarques (facultatif)",
    submit: "Envoyer pour validation",
    decision: "Décision",
    approve: "Approuver",
    reject: "Rejeter",
    reason: "Motif (10 caractères au moins)",
    save: "Enregistrer",
    processing: "Traitement…",
    ok: "Enregistré.",
    bad: "Vérifiez les champs, et reconnectez-vous avec votre code de sécurité.",
    conflict: "Quelqu’un vient de la modifier : rechargez la page.",
    approved: "Approuvé",
    submitted: "À valider",
    rejected: "Rejeté",
  },
  ar: {
    title: "الأدلة الرسمية",
    intro: "الوثائق المطلوبة قبل الفتح للعموم. لا تكتبوا أي كلمة سر.",
    add: "إضافة دليل",
    addLead: "وثيقة، ومن أصدرها، وما تغطيه.",
    missing: "ناقص",
    queue: "الأدلة المستلمة",
    empty: "لا توجد أدلة.",
    four: "يعتمد كل دليل شخص غير كاتبه. لا يُنشر شيء تلقائياً.",
    kind: "النوع",
    env: "لأي موقع",
    ref: "المرجع الرسمي",
    name: "العنوان",
    issuer: "صادر عن",
    issued: "تاريخ الوثيقة",
    expires: "صالح إلى غاية (اختياري)",
    storage: "مكان حفظ الأصل",
    hash: "الوثيقة (تبقى على جهازكم)",
    scope: "ما تغطيه الوثيقة",
    notes: "ملاحظات (اختياري)",
    submit: "إرسال",
    decision: "القرار",
    approve: "اعتماد",
    reject: "رفض",
    reason: "السبب (10 أحرف على الأقل)",
    save: "حفظ",
    processing: "جارٍ التنفيذ…",
    ok: "تم الحفظ.",
    bad: "تحققوا من الحقول وأعيدوا الدخول برمز الأمان.",
    conflict: "عدّله شخص آخر للتو: أعيدوا تحميل الصفحة.",
    approved: "معتمد",
    submitted: "بانتظار التحقق",
    rejected: "مرفوض",
  },
} as const;
type Copy = (typeof copy)[keyof typeof copy];
function Feedback({ s, m }: { s: ValidationActionState; m: Copy }) {
  const text = s.status === "success" ? m.ok : s.status === "error" ? (s.reason === "CONFLICT" ? m.conflict : m.bad) : "";
  return <p role={s.status === "error" ? "alert" : "status"} aria-live="polite">{text}</p>;
}
/** The file never leaves the computer: only its fingerprint is sent, to prove later that the document is the same. */
function ProofFile({ id, label, locale }: { id: string; label: string; locale: "fr" | "ar" }) {
  const [hash, setHash] = useState("");
  async function read(file: File | undefined) {
    if (!file) return setHash("");
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    setHash([...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join(""));
  }
  return (
    <WorkspaceField id={id} label={label} hint={hash ? (locale === "ar" ? "تمت قراءة الوثيقة." : "Document lu.") : locale === "ar" ? "نحتفظ ببصمتها فقط لإثبات أنها لم تتغير." : "Nous gardons seulement son empreinte, pour prouver qu’il n’a pas changé."}>
      <input id={id} type="file" required aria-describedby={`${id}-hint`} onChange={(event) => void read(event.target.files?.[0])} />
      <input type="hidden" name="evidenceSha256" value={hash} />
    </WorkspaceField>
  );
}
function Decision({ item, locale, module, keyValue, m }: { item: ExternalValidationDashboard["cases"][number]; locale: "fr" | "ar"; module: AdminV41Module; keyValue: string; m: Copy }) {
  const id = useId(),
    [s, a, p] = useActionState(decideExternalValidation, idle);
  return (
    <details className="ws-more">
      <summary>{m.decision}</summary>
      <form action={a} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="module" value={module} />
        <input type="hidden" name="caseId" value={item.id} />
        <input type="hidden" name="expectedRowVersion" value={item.row_version} />
        <input type="hidden" name="idempotencyKey" value={keyValue} />
        <input type="hidden" name="ruleVersion" value={RULE_VERSION} />
        <WorkspaceField id={id + "d"} label={m.decision}>
          <select id={id + "d"} name="decision" required defaultValue="">
            <ChooseDecisionOption locale={locale} />
            <option value="APPROVE">{m.approve}</option>
            <option value="REJECT">{m.reject}</option>
          </select>
        </WorkspaceField>
        <WorkspaceField id={id + "r"} label={m.reason} wide>
          <textarea id={id + "r"} name="reason" minLength={10} required />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button className="admin-primary-cta" disabled={p}>{p ? m.processing : m.save}</button>
          <Feedback s={s} m={m} />
        </div>
      </form>
    </details>
  );
}
export function ExternalValidationPanel({ dashboard, locale, module, submitKey, decisionKeys }: { dashboard: ExternalValidationDashboard; locale: "fr" | "ar"; module: AdminV41Module; submitKey: string; decisionKeys: Record<string, string> }) {
  const m = copy[locale],
    kinds = locale === "fr" ? kindFr : kindAr,
    places = environments[locale],
    id = useId(),
    [s, a, p] = useActionState(submitExternalValidation, idle),
    stateLabel = { APPROVED: m.approved, SUBMITTED: m.submitted, REJECTED: m.rejected };
  const firstMissing = dashboard.checklist.find((item) => !item.approved)?.kind;
  return (
    <>
      <section className="client-card client-stack" aria-labelledby="validation-title">
        <WorkspaceHeading id="validation-title" Icon={FileCheck2} tone="mint" title={m.title} detail={m.intro} />
        <ul className="ws-checklist">
          {dashboard.checklist.map((item) => (
            <li key={item.kind}>
              <span>{kinds[item.kind]}</span>
              <span className="client-status-chip" data-tone={item.approved ? "mint" : "peach"}>{item.approved ? m.approved : m.missing}</span>
            </li>
          ))}
        </ul>
        <p className="client-access-note">{m.four}</p>
      </section>
      {dashboard.capabilities.can_submit ? (
        <WorkspaceDisclosure Icon={FilePlus2} tone="coral" title={m.add} detail={m.addLead}>
          <form action={a} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="module" value={module} />
            <input type="hidden" name="idempotencyKey" value={submitKey} />
            <WorkspaceField id={id + "k"} label={m.kind}>
              <select id={id + "k"} name="kind" defaultValue={firstMissing}>
                {externalValidationKinds.map((kind) => <option key={kind} value={kind}>{kinds[kind]}</option>)}
              </select>
            </WorkspaceField>
            <WorkspaceField id={id + "e"} label={m.env}>
              <select id={id + "e"} name="environment">
                <option value="DEVELOPMENT">{places.DEVELOPMENT}</option>
                <option value="STAGING">{places.STAGING}</option>
                {dashboard.capabilities.is_super_admin ? <option value="PRODUCTION">{places.PRODUCTION}</option> : null}
              </select>
            </WorkspaceField>
            <WorkspaceField id={id + "title"} label={m.name}><input id={id + "title"} name="title" minLength={3} maxLength={240} required /></WorkspaceField>
            <WorkspaceField id={id + "issuer"} label={m.issuer}><input id={id + "issuer"} name="issuer" minLength={2} maxLength={160} required /></WorkspaceField>
            <WorkspaceField id={id + "ref"} label={m.ref}><input id={id + "ref"} name="referenceCode" minLength={3} maxLength={160} required /></WorkspaceField>
            <WorkspaceField id={id + "storage"} label={m.storage}><input id={id + "storage"} name="storageReference" minLength={3} maxLength={500} required /></WorkspaceField>
            <WorkspaceField id={id + "issued"} label={m.issued}><input id={id + "issued"} name="issuedOn" type="date" required /></WorkspaceField>
            <WorkspaceField id={id + "expires"} label={m.expires}><input id={id + "expires"} name="expiresOn" type="date" /></WorkspaceField>
            <ProofFile id={id + "file"} label={m.hash} locale={locale} />
            <WorkspaceField id={id + "scope"} label={m.scope} wide><textarea id={id + "scope"} name="scope" minLength={3} maxLength={1000} required /></WorkspaceField>
            <WorkspaceField id={id + "notes"} label={m.notes} wide><textarea id={id + "notes"} name="notes" maxLength={2000} /></WorkspaceField>
            <div className="ws-form__foot">
              <button className="admin-primary-cta" disabled={p}>{p ? m.processing : m.submit}</button>
              <Feedback s={s} m={m} />
            </div>
          </form>
        </WorkspaceDisclosure>
      ) : null}
      {dashboard.cases.length ? (
        <section className="client-card" aria-labelledby="validation-queue">
          <WorkspaceHeading id="validation-queue" Icon={FileText} title={m.queue} />
          <div className="ws-cards">
            {[...dashboard.cases].sort((x, y) => Number(y.status === "SUBMITTED") - Number(x.status === "SUBMITTED")).map((item) => (
              <article key={item.id} className="client-card">
                <div className="ws-cards__head">
                  <h3>{item.title}</h3>
                  <span className="client-status-chip" data-tone={item.status === "APPROVED" ? "mint" : item.status === "REJECTED" ? "coral" : "peach"}>{stateLabel[item.status]}</span>
                </div>
                <dl className="ws-lines">
                  <div><dt>{m.kind}</dt><dd>{kinds[item.kind]}</dd></div>
                  <div><dt>{m.env}</dt><dd>{places[item.environment]}</dd></div>
                  <div><dt>{m.issuer}</dt><dd>{item.issuer}</dd></div>
                  <div><dt>{m.issued}</dt><dd>{formatCivilDay(item.issued_on, locale)}</dd></div>
                  <div><dt>{m.storage}</dt><dd>{item.storage_reference}</dd></div>
                </dl>
                {item.status === "SUBMITTED" && dashboard.capabilities.can_approve ? <Decision item={item} locale={locale} module={module} keyValue={decisionKeys[item.id]!} m={m} /> : null}
              </article>
            ))}
          </div>
        </section>
      ) : (
        <WorkspaceEmpty Icon={FileText} title={m.empty} detail={m.addLead} />
      )}
    </>
  );
}

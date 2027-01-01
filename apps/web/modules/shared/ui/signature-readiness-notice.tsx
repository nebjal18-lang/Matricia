import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { SignatureReadiness } from "@/modules/shared/lib/contracts-missions/signature-readiness";

const statusText: Record<SignatureReadiness["status"], readonly [string, string]> = {
  NOT_CONFIGURED: ["Le service de signature et ses règles doivent être choisis et configurés avant tout envoi.", "يجب اختيار خدمة التوقيع وقواعدها وإعدادها قبل أي إرسال."],
  DOCUMENT_ARCHIVE_REQUIRED: ["Le document exact doit être enregistré et vérifié avant la signature.", "يجب حفظ المستند نفسه والتحقق منه قبل التوقيع."],
  ENVELOPE_REQUIRED: ["Le dossier de signature de cette version doit être préparé avant l’envoi.", "يجب إعداد ملف توقيع هذه النسخة قبل الإرسال."],
  AUTHORITIES_REQUIRED: ["Matricia doit vérifier que chaque signataire a le droit de signer.", "يجب أن تتحقق ماتريسيا من أن لكل موقع حق التوقيع."],
  READY_TO_SUBMIT: ["Tout est prêt : cette version peut être envoyée à la signature.", "كل شيء جاهز: يمكن إرسال هذه النسخة للتوقيع."],
  AWAITING_PROVIDER: ["La signature attend le retour vérifié du service de signature. Une preuve saisie à la main ne le remplace pas.", "ينتظر التوقيع الرد المتحقق منه من خدمة التوقيع. ولا يعوضه إثبات مدخل يدوياً."],
  SIGNED: ["Une preuve de signature vérifiée a été enregistrée pour cette version.", "تم تسجيل إثبات توقيع متحقق منه لهذه النسخة."],
  BLOCKED: ["Les signatures doivent être vérifiées par Matricia avant de continuer.", "يجب أن تتحقق ماتريسيا من التوقيعات قبل المتابعة."],
};
const levels: Record<string, readonly [string, string]> = { SIMPLE: ["simple", "بسيط"], ADVANCED: ["avancée", "متقدم"], QUALIFIED: ["qualifiée", "مؤهل"] };

/** Where the signature of a contract stands. A trial signature is always said to have no legal value. */
export function SignatureReadinessNotice({ locale, readiness }: { locale: Locale; readiness?: SignatureReadiness | null }) {
  const side = locale === "fr" ? 0 : 1;
  const t = (fr: string, ar: string) => (side === 0 ? fr : ar);
  const level = readiness?.requested_level;
  const trial = readiness?.environment === "DEV" || readiness?.environment === "STAGING";
  // A contract already running without a verified signature can no longer be sent: only that sentence helps the reader.
  const legacy = readiness?.reason === "SIGNATURE_LEGACY_PROOF_UNVERIFIED";
  const text = !readiness
    ? t("Le suivi de signature est momentanément indisponible. Aucun envoi ni signature n’est confirmé.", "متابعة التوقيع غير متاحة مؤقتاً. لم يتم تأكيد أي إرسال أو توقيع.")
    : readiness.development_mock
      ? t("Simulation de signature non contractuelle. Elle n’engage personne.", "محاكاة توقيع غير تعاقدية. لا تلزم أحداً.")
      : legacy
        ? t("Ce contrat a été activé sans preuve de signature vérifiée. Il ne peut plus être envoyé à la signature.", "فُعّل هذا العقد دون إثبات توقيع متحقق منه. لم يعد بالإمكان إرساله للتوقيع.")
        : statusText[readiness.status][side];
  return (
    <section className="ws-panel">
      <h4>{t("Signature du contrat", "توقيع العقد")}</h4>
      <p role={readiness ? "status" : "alert"}>{text}</p>
      {level ? <p>{t("Type de signature demandé", "نوع التوقيع المطلوب")} : {levels[level]?.[side] ?? t("à vérifier", "يتطلب التحقق")}</p> : null}
      {trial ? <p><small>{t("Signature d’essai, sans valeur légale.", "توقيع تجريبي (بيئة الاختبار)، دون قيمة قانونية.")}</small></p> : null}
      {readiness?.envelope_id ? (
        <details>
          <summary className="min-h-11 cursor-pointer">{t("Référence du dossier de signature", "مرجع ملف التوقيع")}</summary>
          <p className="break-all font-mono text-xs" dir="ltr">{readiness.envelope_id}</p>
        </details>
      ) : null}
    </section>
  );
}

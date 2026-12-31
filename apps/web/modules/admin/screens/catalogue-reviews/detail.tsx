"use client";
import { FilePenLine } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useActionState,useEffect } from "react";
import { useRouter } from "next/navigation";
import { presentDateTime } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { manageEditorialReview } from "./actions";
import type { EditorialDetail,EditorialState } from "./model";

const KIND_LABELS: Record<string, [string, string]> = {
  LIBRARY: ["Bibliothèque", "مكتبة"],
  CATEGORY: ["Catégorie", "فئة"],
  SUBCATEGORY: ["Sous-catégorie", "فئة فرعية"],
  SERVICE: ["Service", "خدمة"],
  RULE: ["Règle", "قاعدة"],
  RELEASE: ["Publication", "نشر"],
};

const FIELD_LABELS: Record<string, [string, string]> = {
  title_fr: ["Titre FR", "العنوان FR"],
  title_ar: ["Titre AR", "العنوان AR"],
  name_fr: ["Nom FR", "الاسم FR"],
  name_ar: ["Nom AR", "الاسم AR"],
  label_fr: ["Libellé FR", "التسمية FR"],
  label_ar: ["Libellé AR", "التسمية AR"],
  description_fr: ["Description FR", "الوصف FR"],
  description_ar: ["Description AR", "الوصف AR"],
  code: ["Code", "الرمز"],
  version: ["Version", "النسخة"],
  status: ["Statut", "الحالة"],
  audience: ["Audience", "الجمهور"],
};

function kindLabel(kind: string, locale: Locale) {
  const hit = KIND_LABELS[kind];
  return hit ? (locale === "ar" ? hit[1] : hit[0]) : kind;
}

function fieldLabel(key: string, locale: Locale) {
  const hit = FIELD_LABELS[key];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  return key.replaceAll("_", " ");
}

/** Keys, digests and internal identifiers say nothing to the person who reads the text. */
function hiddenField(key: string) {
  return key === "id" || key.endsWith("_id") || key.endsWith("_hash") || key.endsWith("_by") || ["row_version", "code", "key", "rule_key", "idempotency_key", "engine_version", "policy_version"].includes(key);
}

/** One value in words: a list stays a list, a structure is laid out line by line, never raw data. */
function fieldValue(raw: unknown, key: string, locale: Locale): string {
  if (raw == null || raw === "") return "—";
  if (typeof raw === "boolean") return raw ? (locale === "ar" ? "نعم" : "Oui") : locale === "ar" ? "لا" : "Non";
  if (typeof raw === "number") return String(raw);
  if (typeof raw === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/u.test(raw)) return presentDateTime(raw, locale);
    return key === "status" || /^[A-Z][A-Z0-9_]{2,}$/u.test(raw) ? localizeStatus(raw, locale) : raw;
  }
  if (Array.isArray(raw)) return raw.length ? raw.map((item) => fieldValue(item, key, locale)).join("\n") : "—";
  return Object.entries(raw as Record<string, unknown>).filter(([inner]) => !hiddenField(inner)).map(([inner, value]) => `${fieldLabel(inner, locale)} : ${fieldValue(value, inner, locale)}`).join("\n") || "—";
}

function BusinessFields({ value, locale }: { value: Record<string, unknown>; locale: Locale }) {
  const entries = Object.entries(value).filter(([key]) => !hiddenField(key));
  return (
    <dl className="ws-lines">
      {entries.map(([key, raw]) => (
        <div key={key}>
          <dt>{fieldLabel(key, locale)}</dt>
          <dd className="whitespace-pre-wrap break-words" dir="auto">
            {fieldValue(raw, key, locale)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function releaseItemName(version: Record<string, unknown>, locale: Locale) {
  const value = ["name", "title", "label"].map((key) => version[`${key}_${locale}`] ?? version[`${key}_fr`]).find((item) => typeof item === "string" && item);
  return typeof value === "string" ? value : null;
}

export function EditorialReviewDetail({ locale, detail, idempotencyKey, scheduleKey }: { locale: Locale; detail: EditorialDetail; idempotencyKey: string; scheduleKey: string }) {
  const [state, action, pending] = useActionState(manageEditorialReview, { status: "idle" } as EditorialState);
  const router = useRouter();
  const ar = locale === "ar";
  const t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);
  const status = String(detail.version.status ?? "");
  const named = ["name", "title", "label"].map((key) => detail.version[`${key}_${locale}`] ?? detail.version[`${key}_fr`]).find((value) => typeof value === "string" && value);
  const title = typeof named === "string" ? named : t("Changement à relire", "تغيير للمراجعة");
  return (
    <section className="client-card client-stack" aria-labelledby="editorial-detail">
      <WorkspaceHeading id="editorial-detail" Icon={FilePenLine} title={title} detail={`${kindLabel(detail.request.targetType, locale)} · ${t("demandé le", "طُلب في")} ${presentDateTime(detail.request.requestedAt, locale)}`}>
        <span className="client-status-chip" data-tone={status === "APPROVED" || status === "PUBLISHED" ? "mint" : "peach"}>
          {localizeStatus(status || detail.request.status || "IN_REVIEW", locale)}
        </span>
      </WorkspaceHeading>
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="client-access-note">
          {state.status === "error"
            ? t("Rien n’est enregistré. Vérifiez votre motif, la case cochée, et que la demande vient d’une autre personne que vous.", "لم يُسجل شيء. تحققوا من السبب ومن الخانة ومن أن شخصاً آخر قدّم الطلب.")
            : state.reason === "CATALOG_RELEASE_SCHEDULED"
              ? t("La mise en ligne est prévue à la date choisie.", "تمت برمجة النشر في التاريخ المختار.")
              : t("Votre décision est enregistrée. La mise en ligne se fait à part.", "تم تسجيل قراركم. يتم النشر بشكل منفصل.")}
        </p>
      )}
      <h3>{t("Le texte proposé", "النص المقترح")}</h3>
      <BusinessFields value={detail.version} locale={locale} />
      {detail.previousVersion ? (
        <details className="ws-more">
          <summary>{t("Comparer avec la version d’avant", "المقارنة بالنسخة السابقة")}</summary>
          <BusinessFields value={detail.previousVersion} locale={locale} />
        </details>
      ) : null}
      {detail.releaseItems.length ? (
        <section>
          <h3>{t("Ce que contient cette version", "محتوى هذا الإصدار")}</h3>
          {detail.releaseItems.map((item, index) => (
            <details key={index} className="ws-more">
              <summary>{releaseItemName(item.version, locale) ?? `${t("Élément", "عنصر")} ${index + 1}`}</summary>
              <BusinessFields value={item.version} locale={locale} />
            </details>
          ))}
        </section>
      ) : null}
      {detail.reviewedSnapshot ? (
        <details className="ws-more">
          <summary>{t("Voir le texte relu lors de la décision", "عرض النص المراجع وقت القرار")}</summary>
          <BusinessFields value={detail.reviewedSnapshot} locale={locale} />
        </details>
      ) : null}
      {!detail.reviewedSnapshot && (!detail.request.status || detail.request.status === "IN_REVIEW") ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="requestId" value={detail.request.id} />
          <input type="hidden" name="rowVersion" value={detail.request.rowVersion} />
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <WorkspaceField id="editorial-reason" wide label={t("Motif", "السبب")} hint={t("10 caractères au moins. L’auteur le lira.", "10 أحرف على الأقل. سيقرأه الكاتب.")}>
            <textarea id="editorial-reason" name="reason" rows={3} required minLength={10} maxLength={2000} aria-describedby="editorial-reason-hint" />
          </WorkspaceField>
          <label className="ws-check ws-form__wide">
            <input type="checkbox" name="reviewConfirmed" /> {t("J’ai lu le français et l’arabe (nécessaire pour approuver).", "قرأت النصين الفرنسي والعربي (ضروري للموافقة).")}
          </label>
          <div className="ws-form__foot">
            <button className="admin-primary-cta" name="intent" value="APPROVE" disabled={pending}>
              {t("Approuver", "الموافقة")}
            </button>
            <button className="admin-soft-cta" name="intent" value="REJECT" disabled={pending}>
              {t("Refuser", "رفض")}
            </button>
          </div>
        </form>
      ) : null}
      {detail.request.targetType === "RELEASE" && status === "APPROVED" && detail.snapshotHash && detail.releaseRowVersion ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="intent" value="schedule" />
          <input type="hidden" name="releaseId" value={String(detail.version.id)} />
          <input type="hidden" name="rowVersion" value={detail.releaseRowVersion} />
          <input type="hidden" name="snapshotHash" value={detail.snapshotHash} />
          <input type="hidden" name="idempotencyKey" value={scheduleKey} />
          <h3 className="ws-form__wide">{t("Choisir la date de mise en ligne", "اختيار تاريخ النشر")}</h3>
          <WorkspaceField id="editorial-from" label={t("Début", "البداية")} hint={t("Heure GMT, celle du Maroc.", "بتوقيت غرينتش، توقيت المغرب.")}>
            <input id="editorial-from" name="effectiveFrom" type="datetime-local" required aria-describedby="editorial-from-hint" />
          </WorkspaceField>
          <WorkspaceField id="editorial-until" label={t("Fin", "النهاية")} hint={t("Facultatif.", "اختياري.")}>
            <input id="editorial-until" name="effectiveUntil" type="datetime-local" aria-describedby="editorial-until-hint" />
          </WorkspaceField>
          <label className="ws-check ws-form__wide">
            <input type="checkbox" name="scheduleConfirmed" required /> {t("Je confirme ces dates.", "أؤكد هذه التواريخ.")}
          </label>
          <div className="ws-form__foot">
            <button className="admin-primary-cta" disabled={pending}>
              {t("Prévoir la mise en ligne", "برمجة النشر")}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

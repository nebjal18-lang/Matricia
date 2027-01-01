"use client";
import type { ChangeEvent } from "react";
type Fields = { field: (name: string) => { value: string; onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void } };
export function ServiceDetailsFields({ fields, locale, editable = true }: { fields: Fields; locale: "fr" | "ar"; editable?: boolean }) {
  const ar = locale === "ar";
  const options = [
    ["creditEligible", "Éligible aux crédits", "مؤهل للأرصدة"],
    ["volumeEligible", "Éligible aux accords de volume", "مؤهل لاتفاقيات الحجم"],
    ["recurringEligible", "Service récurrent possible", "خدمة متكررة ممكنة"],
    ["trialEligible", "Essai possible", "تجربة ممكنة"],
    ["rfqRequired", "Devis obligatoire avant commande", "عرض سعر إلزامي قبل الطلب"],
    ["fixedFulfillmentAllowed", "Exécution à prix fixe autorisée", "تنفيذ بسعر ثابت مسموح"],
    ["sensitive", "Service sensible : identité vérifiée deux fois", "خدمة حساسة: تحقق مزدوج من الهوية"],
  ] as const;
  return (
    <fieldset disabled={!editable} className="ws-form ws-form__wide" data-pairs="true">
      <legend className="sr-only">{ar ? "مواصفات الخدمة ومخرجاتها" : "Spécifications et livrables du service"}</legend>
      <input type="hidden" name="serviceOptionsPresent" value="yes" />
      <label className="ws-field">
        <span>{ar ? "الوصف المفصل بالفرنسية (اختياري)" : "Description détaillée en français (facultatif)"}</span>
        <textarea name="longDescriptionFr" {...fields.field("longDescriptionFr")} maxLength={20000} rows={4} lang="fr" dir="ltr" />
      </label>
      <label className="ws-field">
        <span>{ar ? "الوصف المفصل بالعربية (اختياري)" : "Description détaillée en arabe (facultatif)"}</span>
        <textarea name="longDescriptionAr" {...fields.field("longDescriptionAr")} maxLength={20000} rows={4} lang="ar" dir="rtl" />
      </label>
      <label className="ws-field">
        <span>{ar ? "ما يستلمه العميل، بالفرنسية" : "Ce que le client reçoit, en français"}</span>
        <textarea name="deliverablesFr" {...fields.field("deliverablesFr")} maxLength={30000} rows={4} lang="fr" dir="ltr" />
        <small>{ar ? "سطر لكل مخرج." : "Un livrable par ligne."}</small>
      </label>
      <label className="ws-field">
        <span>{ar ? "ما يستلمه العميل، بالعربية" : "Ce que le client reçoit, en arabe"}</span>
        <textarea name="deliverablesAr" {...fields.field("deliverablesAr")} maxLength={30000} rows={4} lang="ar" dir="rtl" />
        <small>{ar ? "نفس الأسطر وبنفس الترتيب." : "Les mêmes lignes, dans le même ordre."}</small>
      </label>
      <label className="ws-field">
        <span>{ar ? "وحدة القياس بالفرنسية" : "Unité de mesure en français"}</span>
        <input name="unitLabelFr" {...fields.field("unitLabelFr")} required maxLength={120} lang="fr" dir="ltr" />
      </label>
      <label className="ws-field">
        <span>{ar ? "وحدة القياس بالعربية" : "Unité de mesure en arabe"}</span>
        <input name="unitLabelAr" {...fields.field("unitLabelAr")} required maxLength={120} lang="ar" dir="rtl" />
      </label>
      <div className="ws-checks ws-form__wide">
        {options.map(([name, fr, arabic]) => {
          const field = fields.field(name);
          return (
            <label key={name} className="ws-check">
              <input type="checkbox" name={name} value="yes" checked={field.value === "yes"} onChange={field.onChange} />
              <span>{ar ? arabic : fr}</span>
            </label>
          );
        })}
      </div>
      {/* Opens by itself when a required value is missing: a hidden invalid field cannot be corrected. */}
      <details className="ws-more ws-form__wide" open={["serviceType", "baseCurrency", "sortOrder"].some((name) => !fields.field(name).value) || undefined}>
        <summary>{ar ? "إعدادات تقنية" : "Réglages techniques"}</summary>
        <p className="client-access-note">
          {ar ? "تُحفظ مع هذا الإصدار وتخضع لمراجعته. لا تعدّلوها إلا بطلب من Matricia." : "Enregistrés avec cette version et relus avec elle. À modifier seulement à la demande de Matricia."}
        </p>
        <div className="ws-form">
          <label className="ws-field">
            <span>{ar ? "نوع الخدمة" : "Type de service"}</span>
            <input name="serviceType" {...fields.field("serviceType")} required pattern="[A-Z][A-Z0-9_]{1,79}" maxLength={80} dir="ltr" />
          </label>
          <label className="ws-field">
            <span>{ar ? "عملة المرجع" : "Devise de référence"}</span>
            <input name="baseCurrency" {...fields.field("baseCurrency")} required pattern="[A-Z]{3}" maxLength={3} dir="ltr" />
          </label>
          <label className="ws-field">
            <span>{ar ? "ترتيب الظهور" : "Ordre d’affichage"}</span>
            <input name="sortOrder" {...fields.field("sortOrder")} required type="number" min={0} max={100000} step={1} />
          </label>
          <label className="ws-field ws-form__wide">
            <span>{ar ? "إعدادات التنفيذ (JSON)" : "Configuration d’exécution (JSON)"}</span>
            <textarea name="fulfillmentConfig" {...fields.field("fulfillmentConfig")} rows={5} maxLength={100000} dir="ltr" className="font-mono" />
          </label>
          <label className="ws-field ws-form__wide">
            <span>{ar ? "قواعد الظهور (JSON)" : "Règles de visibilité (JSON)"}</span>
            <textarea name="visibilityRules" {...fields.field("visibilityRules")} rows={5} maxLength={100000} dir="ltr" className="font-mono" />
          </label>
        </div>
      </details>
    </fieldset>
  );
}

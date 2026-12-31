import Link from "@/modules/shared/ui/intent-link";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { DisputeEvidenceContext } from "@/modules/shared/lib/disputes/evidence-context";
import type { DisputeMessages } from "./messages";

export function EvidenceFields({ m, context, unavailable, locale = "fr" }: { locale?: "fr" | "ar"; m: DisputeMessages; context?: DisputeEvidenceContext; unavailable?: boolean }) {
  const ar = locale === "ar";
  const groups = context
    ? [
        { name: "documentId", title: ar ? "وثائق الخزنة المتحقق منها" : "Pièces vérifiées du coffre", rows: context.documents },
        { name: "sourceMessageId", title: ar ? "رسائل الملف" : "Messages du dossier", rows: context.messages },
        { name: "deliveryProofId", title: ar ? "أدلة التسليم حسب النسخة" : "Preuves de livraison par version", rows: context.deliveries },
      ]
    : [];
  return (
    <fieldset className="ws-panel ws-form__wide">
      <legend>{m.evidence}</legend>
      <label className="ws-field">
        {m.evidenceStatement}
        <Textarea name="evidenceStatement" minLength={1} maxLength={4000} required dir="auto" />
      </label>
      {unavailable ? (
        <p role="alert">
          {ar
            ? "تعذر تحميل مصادر الأدلة. أعد تحميل الملف؛ لا يعني ذلك غياب الوثائق."
            : "Les sources de preuve n’ont pas pu être chargées. Rechargez le dossier ; cela ne signifie pas qu’il ne contient aucune pièce."}
        </p>
      ) : null}
      {context ? (
        <>
          <input type="hidden" name="evidenceOrganizationId" value={context.organizationId} />
          {groups.map((group) => (
            <fieldset key={group.name}>
              <legend>{group.title}</legend>
              {group.rows.length ? (
                group.rows.map((row) => (
                  <label key={row.id} className="ws-check">
                    <input type="checkbox" name={group.name} value={row.id} />
                    <span dir="auto">
                      {row.name}
                      {"version" in row ? ` · ${ar ? "النسخة" : "Version"} ${row.version}` : ""}
                    </span>
                  </label>
                ))
              ) : (
                <p>{ar ? "لا توجد مصادر قابلة للإرفاق في هذه الفئة." : "Aucune source réutilisable dans cette catégorie."}</p>
              )}
            </fieldset>
          ))}
          <p>{ar ? "تُستخرج البصمة والنسخة من المصدر في الخادم، دون تغيير المحتوى الأصلي." : "Le document original reste inchangé."}</p>
          <Link className="client-text-link" href={`/${locale}/${context.party === "provider" ? "sous-traitant" : "client"}/documents?organizationId=${context.organizationId}`}>
            {ar ? "فتح الخزنة لإضافة قطعة أو متابعة فحصها" : "Ouvrir le coffre pour déposer une pièce ou suivre sa vérification"}
          </Link>
          <label className="ws-check">
            <input name="confirmDocumentSharing" type="checkbox" />
            <span>{ar ? "أؤكد إرفاق المصادر المختارة وفق مستوى الرؤية المحدد." : "Je confirme le rattachement des sources sélectionnées selon la visibilité choisie."}</span>
          </label>
        </>
      ) : null}
      <label className="ws-field">
        {m.visibility}
        <select name="visibility">
          {Object.entries(m.visibilities)
            .filter(([value]) => !context || value !== (context.party === "provider" ? "CLIENT_ONLY" : "PROVIDER_ONLY"))
            .map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </select>
      </label>
      <small>{m.immutable}</small>
    </fieldset>
  );
}

"use client";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useState } from "react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { openAction } from "./actions";
import { idle } from "./state";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { DisputeMessages } from "./messages";
import type { DisputeOpenContext } from "./open-context";
export function OpenForm({
  locale,
  context,
  missionTitles = {},
  m,
  keyValue,
}: {
  locale: "fr" | "ar";
  context: DisputeOpenContext;
  missionTitles?: Record<string, string>;
  m: DisputeMessages;
  keyValue: string;
}) {
  const [s, action, pending] = useActionState(openAction, idle);
  const [missionId, setMissionId] = useState(context.missions[0]?.id ?? "");
  const mission = context.missions.find((row) => row.id === missionId);
  const ready = Boolean(mission?.policy_ready && mission.obligations.length && context.documents.length);
  const ar = locale === "ar";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <h3 className="ws-form__wide">{ar ? "1. ما حدث" : "1. Ce qui s’est passé"}</h3>

      <WorkspaceField id="dispute-mission" label={m.mission}>
        <select id="dispute-mission" name="missionId" value={missionId} onChange={(event) => setMissionId(event.target.value)} required>
          {context.missions.map((row, index) => (
            <option key={row.id} value={row.id}>
              {ar ? `المهمة ${index + 1}` : `Mission ${index + 1}`} —{" "}
              {missionTitles[row.id] ?? (row.obligations[0] ? (ar ? row.obligations[0].label_ar : row.obligations[0].label_fr) : workflowStatusLabel(row.status, locale))}
            </option>
          ))}
        </select>
      </WorkspaceField>
      <WorkspaceField id="dispute-obligation" label={m.obligation}>
        <select id="dispute-obligation" key={missionId} name="obligationKey" required>
          <option value="">{ar ? "اختر الالتزام المعني" : "Choisissez une ligne du contrat"}</option>
          {mission?.obligations.map((item) => (
            <option key={item.key} value={item.key}>
              {ar ? item.label_ar : item.label_fr}
            </option>
          ))}
        </select>
      </WorkspaceField>
      <WorkspaceField id="dispute-urgency" label={m.urgency}>
        <select id="dispute-urgency" name="urgency">
          <option value="STANDARD">{ar ? "عادي" : "Normale"}</option>
          <option value="URGENT">{ar ? "مستعجل" : "Urgente"}</option>
        </select>
      </WorkspaceField>

      {mission && !mission.policy_ready ? (
        <p role="alert" className="client-access-note ws-form__wide">
          {ar
            ? "لا يحدد هذا العقد كيفية حل النزاع. اطلبوا من Matricia مراجعة الملف قبل الإرسال."
            : "Ce contrat ne dit pas comment régler un litige. Demandez à Matricia de vérifier le dossier avant l’envoi."}
        </p>
      ) : null}
      <WorkspaceField id="dispute-description" label={m.description} hint={ar ? "التواريخ والوقائع وما كنتم تنتظرونه." : "Les dates, les faits, et ce que vous attendiez."} wide>
        <textarea id="dispute-description" aria-describedby="dispute-description-hint" name="description" rows={4} minLength={10} maxLength={4000} required dir="auto" />
      </WorkspaceField>
      <h3 className="ws-form__wide" id="dispute-evidence">
        {ar ? "2. أدلتكم" : "2. Vos preuves"}
      </h3>
      <WorkspaceField id="dispute-evidence-statement" label={m.evidenceStatement} wide>
        <textarea id="dispute-evidence-statement" name="evidenceStatement" rows={3} minLength={1} maxLength={4000} required dir="auto" />
      </WorkspaceField>
      <div role="group" aria-labelledby="dispute-documents" className="ws-form__wide client-stack">
        <div className="ws-cards__head">
          <strong id="dispute-documents">{ar ? "الوثائق المرفقة" : "Pièces à joindre"}</strong>
          <Link href={`/${locale}/client/documents?organizationId=${context.organization_id}`} className="client-text-link">
            {ar ? "إضافة وثيقة" : "Ajouter une pièce"}
          </Link>
        </div>
        {context.documents.length ? (
          <div className="ws-check-grid">
            {context.documents.map((document) => (
              <label key={document.id} className="ws-check">
                <input type="checkbox" name="documentId" value={document.id} />
                <span dir="auto" className="break-words">
                  {document.name}
                </span>
              </label>
            ))}
          </div>
        ) : null}
        <p className="client-access-note">
          {context.documents.length
            ? ar
              ? "اختاروا وثيقة واحدة على الأقل. "
              : "Choisissez au moins une pièce. "
            : ar
              ? "لا توجد وثيقة تم التحقق منها بعد. "
              : "Aucune pièce vérifiée pour le moment. "}
          {m.immutable}
        </p>
      </div>
      <WorkspaceField id="dispute-visibility" label={m.visibility}>
        <select id="dispute-visibility" name="visibility">
          {Object.entries(m.visibilities)
            .filter(([value]) => value !== "PROVIDER_ONLY")
            .map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </select>
      </WorkspaceField>
      <label className="ws-check">
        <input type="checkbox" name="confirmDocumentSharing" required />
        <span>{ar ? "أوافق على إرفاق هذه الوثائق بالنزاع." : "J’accepte de joindre ces pièces au litige."}</span>
      </label>
      {s.status === "error" ? (
        <p role="alert" className="client-access-note ws-form__wide">
          {s.reason === "VALIDATION" ? m.validation : m.error}
        </p>
      ) : null}
      {s.status === "success" ? (
        <p role="status" className="client-access-note ws-form__wide">
          {m.success}
        </p>
      ) : null}
      <div className="ws-form__foot">
        {ready ? (
          <button type="submit" disabled={pending} className="admin-primary-cta">
            {m.open}
          </button>
        ) : (
          <>
            <Link href={`/${locale}/contact?organizationId=${context.organization_id}`} className="admin-primary-cta">
              {ar ? "مراسلة Matricia" : "Écrire à Matricia"}
            </Link>
            <p>
              {ar
                ? "لا يمكن إرسال هذا النزاع بعد: تنقص قاعدة العقد أو وثيقة متحقق منها."
                : "Ce litige ne peut pas encore partir : il manque la règle du contrat ou une pièce vérifiée."}
            </p>
          </>
        )}
      </div>
    </form>
  );
}

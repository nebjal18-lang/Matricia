"use client";
import { PenLine } from "lucide-react";
import { shortReference } from "@/modules/shared/lib/format/display";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useActionState,useState } from "react";
import { openFranchiseMessageAction,sendFranchiseMessageAction,type MessageState } from "./actions";
type Scope = { locale: "fr" | "ar"; organizationId: string; franchiseId: string; commandKey: string };
type MessageRecipient = { rfq_id: string; organization_id: string; kind: "CLIENT" | "PROVIDER"; service_name_fr?: string | null | undefined; service_name_ar?: string | null | undefined; opened_at?: string | null | undefined };
function ScopeFields({ scope, idempotencyKey }: { scope: Scope; idempotencyKey: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={scope.locale} />
      <input type="hidden" name="organizationId" value={scope.organizationId} />
      <input type="hidden" name="franchiseId" value={scope.franchiseId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
    </>
  );
}
function Status({ state, ar }: { state: MessageState; ar: boolean }) {
  return (
    <p role={state.status === "error" ? "alert" : "status"}>
      {state.status === "error"
        ? state.reason === "FORBIDDEN"
          ? ar
            ? "ليس لديكم وصول إلى هذا التبادل."
            : "Vous n’avez pas accès à cet échange."
          : state.reason === "VALIDATION"
            ? ar
              ? "تحققوا من النص. معلومات الاتصال المباشرة محظورة قبل الاختيار."
              : "Vérifiez le texte. Les coordonnées directes sont bloquées avant la sélection."
            : ar
              ? "الخدمة غير متاحة. يمكنكم إعادة المحاولة بأمان."
              : "Le service est indisponible. Vous pouvez réessayer sans dupliquer l’envoi."
        : state.status === "success"
          ? ar
            ? "أُرسلت الرسالة"
            : "Message envoyé"
          : null}
    </p>
  );
}
/** « Client · Site vitrine · 12 décembre 2026 »; several providers of one consultation are numbered, never named. */
function recipientLabel(option: MessageRecipient, options: MessageRecipient[], locale: Scope["locale"]) {
  const ar = locale === "ar";
  const same = options.filter((item) => item.rfq_id === option.rfq_id && item.kind === "PROVIDER");
  const who = option.kind === "CLIENT" ? (ar ? "العميل" : "Client") : `${ar ? "مقدم الخدمة" : "Professionnel"}${same.length > 1 ? ` ${same.indexOf(option) + 1}` : ""}`;
  const service = (ar ? option.service_name_ar : option.service_name_fr) ?? `${ar ? "ملف" : "dossier"} ${shortReference(option.rfq_id)}`;
  return [who, service, option.opened_at ? readableDate(option.opened_at, locale) : null].filter(Boolean).join(" · ");
}

export function OpenFranchiseMessageForm({ scope, options }: { scope: Scope; options: MessageRecipient[] }) {
  const ar = scope.locale === "ar";
  const [state, action, pending] = useActionState(openFranchiseMessageAction, { status: "idle" } as MessageState);
  if (options.length === 0)
    return (
      <section className="client-stack">
        <h2>{ar ? "تبادل جديد مرتبط بملف" : "Nouvel échange lié à un dossier"}</h2>
        <p role="status">
          {ar
            ? "ستتمكنون من فتح تبادل فور فتح استشارة في نطاقكم: يرتبط كل تبادل بملف وبعميل أو مقدم خدمة."
            : "Vous pourrez ouvrir un échange dès qu’une consultation sera ouverte dans votre périmètre : chaque échange est rattaché à un dossier et à un client ou un prestataire."}
        </p>
      </section>
    );
  return (
    <form action={action} className="client-stack">
      <WorkspaceHeading id="new-thread-title" Icon={PenLine} tone="coral" title={ar ? "تبادل جديد مرتبط بملف" : "Nouvel échange lié à un dossier"} detail={ar ? "اختاروا الملف والمستلم: لا يرى هذا التبادل سواكم وسواه." : "Choisissez le dossier et le destinataire : seuls vous et lui voyez cet échange."} />
      <ScopeFields scope={scope} idempotencyKey={scope.commandKey} />
      <fieldset disabled={pending} className="ws-form">
        <label className="ws-field">
          {ar ? "الملف والمستلم" : "Dossier et destinataire"}
          <select name="target" required>
            {options.map((o) => (
              <option key={`${o.rfq_id}:${o.organization_id}`} value={`${o.rfq_id}:${o.organization_id}`}>
                {recipientLabel(o, options, scope.locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="ws-field">
          {ar ? "الموضوع" : "Objet"}
          <input name="subject" required minLength={3} maxLength={160} />
        </label>
        <button type="submit" className="client-cta">
          {ar ? "فتح التبادل" : "Ouvrir l’échange"}
        </button>
      </fieldset>
      <Status state={state} ar={ar} />
    </form>
  );
}
export function SendFranchiseMessageForm({ scope, threadId, locked }: { scope: Scope; threadId: string; locked: boolean }) {
  const ar = scope.locale === "ar";
  const [key, setKey] = useState(scope.commandKey);
  const [body, setBody] = useState("");
  const [state, action, pending] = useActionState(
    async (previous: MessageState, form: FormData) => {
      const result = await sendFranchiseMessageAction(previous, form);
      if (result.status === "success") {
        setKey(crypto.randomUUID());
        setBody("");
      }
      return result;
    },
    { status: "idle" } as MessageState,
  );
  return (
    <form action={action} className="client-stack">
      <ScopeFields scope={scope} idempotencyKey={key} />
      <input type="hidden" name="threadId" value={threadId} />
      <fieldset disabled={pending || locked}>
        <label className="ws-field">
          {ar ? "الرسالة" : "Message"}
          <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} required minLength={1} maxLength={4000} rows={4} />
        </label>
        <p>{ar ? "تُحظر معلومات الاتصال قبل اختيار مقدم الخدمة." : "Les coordonnées directes sont bloquées avant la sélection du prestataire."}</p>
        <button type="submit" className="client-cta">
          {pending ? (ar ? "جارٍ الإرسال…" : "Envoi…") : ar ? "إرسال" : "Envoyer"}
        </button>
      </fieldset>
      <Status state={state} ar={ar} />
    </form>
  );
}

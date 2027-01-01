"use client";
import { useActionState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { replyAssistance,type AssistanceState } from "./actions";

export function AssistanceReply({ id, locale, requestKey }: { id: string; locale: Locale; requestKey: string }) {
  const [state, action, pending] = useActionState(replyAssistance, { status: "idle" } as AssistanceState);
  const ar = locale === "ar";
  return (
    <form action={action} className="ws-form">
      <input name="requestId" type="hidden" value={id} />
      <input name="locale" type="hidden" value={locale} />
      <input name="idempotencyKey" type="hidden" value={requestKey} />
      <div className="ws-field" data-span="full">
        <label htmlFor="assistance-reply">{ar ? "جوابكم" : "Votre réponse"}</label>
        <textarea id="assistance-reply" name="body" minLength={3} maxLength={10000} required rows={6} />
      </div>
      <label className="ws-check">
        <input type="checkbox" name="close" />
        {ar ? "إغلاق الطلب بعد هذا الجواب" : "Clore la demande après cette réponse"}
      </label>
      <div className="ws-form__foot">
        <button type="submit" className="admin-primary-cta" disabled={pending}>{ar ? "إرسال الجواب" : "Envoyer la réponse"}</button>
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
          {state.status === "success"
            ? (ar ? "أرسل الجواب." : "Réponse envoyée.")
            : state.status === "error"
              ? (ar ? "لم يرسل الجواب. تحققوا من صلاحياتكم ثم أعيدوا المحاولة." : "La réponse n’est pas partie. Vérifiez vos droits, puis réessayez.")
              : ""}
        </p>
      </div>
    </form>
  );
}

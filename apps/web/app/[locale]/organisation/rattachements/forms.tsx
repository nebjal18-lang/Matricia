"use client";
import { useActionState,useEffect,useRef,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { requestJoin,decideJoin } from "./actions";
import type { JoinState,JoinWorkspace } from "./model";
const idle: JoinState = { status: "idle" };
function Result({ state, locale }: { state: JoinState; locale: "fr" | "ar" }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.status !== "idle") ref.current?.focus();
  }, [state]);
  if (state.status === "idle") return null;
  const fr = locale === "fr";
  return (
    <p ref={ref} tabIndex={-1} role={state.status === "error" ? "alert" : "status"}>
      {state.status === "success"
        ? state.outcome === "JOIN_REQUEST_RECORDED"
          ? fr
            ? "Votre demande est enregistrée. Si cette entreprise peut être rejointe, ses propriétaires la recevront. Aucun accès n’est accordé automatiquement."
            : "تم تسجيل طلبكم. إذا أمكن الانضمام إلى المؤسسة فسيصل الطلب إلى مالكيها. لا تمنح أي صلاحية تلقائياً."
          : state.outcome === "JOIN_REQUEST_APPROVED"
            ? fr
              ? "Accès en lecture accordé par le propriétaire."
              : "منح المالك صلاحية القراءة."
            : fr
              ? "Demande refusée et décision conservée."
              : "تم رفض الطلب وحفظ القرار."
        : state.reason === "VALIDATION"
          ? fr
            ? "Vérifiez les champs obligatoires."
            : "راجعوا الحقول المطلوبة."
          : state.reason === "CONFLICT"
            ? fr
              ? "La demande a changé. Rechargez avant de décider."
              : "تغير الطلب. أعيدوا التحميل قبل اتخاذ القرار."
            : state.reason === "FORBIDDEN"
              ? fr
                ? "Cette décision exige le propriétaire et une session renforcée."
                : "يتطلب القرار مالك المؤسسة وجلسة معززة."
              : state.reason === "RATE_LIMIT"
                ? fr
                  ? "Trop de demandes aujourd’hui. Réessayez plus tard."
                  : "تم إرسال طلبات كثيرة اليوم. حاولوا لاحقاً."
                : fr
                  ? "Le service est indisponible. Vos droits restent inchangés."
                  : "الخدمة غير متاحة. لم تتغير صلاحياتكم."}
    </p>
  );
}
export function JoinRequestForm({ locale, keyValue }: { locale: "fr" | "ar"; keyValue: string }) {
  const [state, action, pending] = useActionState(requestJoin, idle),
    [fields, setFields] = useState({ ice: "", role: "CLIENT_VIEWER", message: "" });
  const fr = locale === "fr";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      <label className="ws-field">
        {fr ? "ICE de l’entreprise (15 chiffres)" : "معرف المؤسسة الموحد (15 رقماً)"}
        <input
          name="ice"
          required
          pattern="[0-9]{15}"
          maxLength={15}
          inputMode="numeric"
          dir="ltr"
          value={fields.ice}
          onChange={(e) => setFields({ ...fields, ice: e.target.value })}
        />
      </label>
      <label className="ws-field">
        {fr ? "Accès demandé" : "الصلاحية المطلوبة"}
        <select name="role" value={fields.role} onChange={(e) => setFields({ ...fields, role: e.target.value })}>
          <option value="CLIENT_VIEWER">{fr ? "Lecture de l’espace Client" : "قراءة مساحة العميل"}</option>
          <option value="PROVIDER_VIEWER">{fr ? "Lecture de l’espace Prestataire" : "قراءة مساحة مقدم الخدمة"}</option>
        </select>
      </label>
      <label className="ws-field ws-form__wide">
        {fr ? "Votre lien avec cette entreprise" : "علاقتكم بهذه المؤسسة"}
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={1000}
          value={fields.message}
          onChange={(e) => setFields({ ...fields, message: e.target.value })}
        />
      </label>
      <p className="ws-form__wide client-access-note">{fr
          ? "Le propriétaire de l’entreprise reçoit votre demande et décide."
          : "يتوصل مالك المؤسسة بطلبكم ويقرر."}
      </p>
      <Button className="justify-self-start" disabled={pending}>{fr ? "Demander le rattachement" : "طلب الانضمام"}</Button>
      <Result state={state} locale={locale} />
    </form>
  );
}
export function JoinDecisionForm({ locale, keyValue, request }: { locale: "fr" | "ar"; keyValue: string; request: JoinWorkspace["review_requests"][number] }) {
  const [state, action, pending] = useActionState(decideJoin, idle),
    [reason, setReason] = useState("");
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      <input type="hidden" name="id" value={request.id} />
      <input type="hidden" name="version" value={request.row_version} />
      <input type="hidden" name="hash" value={request.request_hash} />
      <label className="ws-field ws-form__wide">
        {locale === "fr" ? "Motif de votre décision" : "سبب قراركم"}
        <textarea name="reason" minLength={10} maxLength={1000} required value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <div className="ws-actions">
        <Button name="accept" value="yes" disabled={pending}>
          {locale === "fr" ? "Accorder la lecture" : "منح صلاحية القراءة"}
        </Button>
        <Button name="accept" value="no" variant="outline" disabled={pending}>
          {locale === "fr" ? "Refuser" : "رفض"}
        </Button>
      </div>
      <Result state={state} locale={locale} />
    </form>
  );
}

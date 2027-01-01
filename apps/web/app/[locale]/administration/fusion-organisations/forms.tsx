"use client";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useEffect,useRef,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { prepareMerge,decideMerge,recordMergeException } from "./actions";
import type { MergeContext,MergeRequest,MergeState } from "./model";
const idle: MergeState = { status: "idle" };
function Feedback({ state, locale }: { state: MergeState; locale: "fr" | "ar" }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.status !== "idle") ref.current?.focus();
  }, [state]);
  if (state.status === "idle") return null;
  const fr = locale === "fr";
  return (
    <p ref={ref} tabIndex={-1} role={state.status === "error" ? "alert" : "status"}>
      {state.status === "success" ? (
        <>
          {state.outcome === "ORGANIZATION_MERGE_EXCEPTION_RECORDED"
            ? fr
              ? "Cas transmis pour étude. Rien n’a été modifié."
              : "تم تسجيل الملف الاستثنائي. لم تتم أي أرشفة."
            : state.outcome === "ORGANIZATION_MERGE_PREPARED"
              ? fr
                ? "Demande envoyée. Une autre personne doit la confirmer."
                : "تم إعداد الملف؛ يجب أن يقرر فيه شخص آخر مؤهل."
              : state.outcome === "ORGANIZATION_MERGED"
                ? fr
                  ? "La fiche en double est rangée."
                  : "تمت أرشفة السجل المكرر غير المستخدم وربطه بالمؤسسة المستهدفة. لم تُنقل صلاحيات أو سجلات أعمال."
                : fr
                  ? "Le rapprochement a été refusé. Les organisations sont conservées."
                  : "تم رفض الدمج. احتُفظ بالمؤسستين."}{" "}
          <Link
            className="inline-flex min-h-11 items-center underline"
            href={
              state.outcome === "ORGANIZATION_MERGE_EXCEPTION_RECORDED"
                ? `/${locale}/administration/fusion-organisations#exceptions`
                : `/${locale}/administration/fusion-organisations?request=${state.requestId}`
            }
          >
            {fr ? "Consulter le dossier" : "عرض الملف"}
          </Link>
        </>
      ) : state.reason === "FORBIDDEN" ? (
        fr ? (
          "Deux personnes habilitées distinctes et une session renforcée sont nécessaires."
        ) : (
          "يلزم شخصان مختلفان مؤهلان وجلسة معززة."
        )
      ) : state.reason === "CONFLICT" ? (
        fr ? (
          "Le dossier ou l’identité a changé. Rechargez et examinez la nouvelle version."
        ) : (
          "تغير الملف أو الهوية. أعيدوا التحميل وراجعوا النسخة الجديدة."
        )
      ) : state.reason === "EXCEPTION_PLAN" ? (
        fr ? (
          "Ce cas exige un plan d’exception. Aucun archivage automatique n’est autorisé."
        ) : (
          "تتطلب هذه الحالة خطة استثنائية. لا يسمح بالأرشفة التلقائية."
        )
      ) : state.reason === "VALIDATION" ? (
        fr ? (
          "Vérifiez la pièce choisie, les motifs et votre confirmation explicite."
        ) : (
          "راجعوا الوثيقة المختارة والأسباب والتأكيد الصريح."
        )
      ) : fr ? (
        "Le service est indisponible. Aucune fusion n’est confirmée."
      ) : (
        "الخدمة غير متاحة. لم يتم تأكيد أي دمج."
      )}
    </p>
  );
}
export function PrepareMergeForm({ context, locale, keyValue }: { context: MergeContext; locale: "fr" | "ar"; keyValue: string }) {
  const [state, action, pending] = useActionState(prepareMerge, idle),
    [fields, setFields] = useState({ proof: "", legalReference: "", reason: "" }),
    fr = locale === "fr";
  return (
    <form action={action} className="grid">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      <input type="hidden" name="source" value={context.source.id} />
      <input type="hidden" name="target" value={context.target.id} />
      <input type="hidden" name="contextHash" value={context.context_hash} />
      <label>
        {fr ? "Document qui le prouve" : "الوثيقة القانونية التي تمت مراجعتها"}
        <select name="proof" required value={fields.proof} onChange={(e) => setFields({ ...fields, proof: e.target.value })}>
          <option value="">{fr ? "Choisir le document" : "اختيار الوثيقة المتحقق منها"}</option>
          {context.proofs.map((p) => (
            <option key={`${p.kind}:${p.id}`} value={`${p.kind}:${p.id}`}>
              {p.title} · {fr ? "version" : "نسخة"} {p.version}
            </option>
          ))}
        </select>
      </label>
      {context.proofs.map((p) => (
        <p key={p.id}>
          <a className="inline-flex min-h-11 items-center underline" href={p.download_path}>
            {fr ? "Ouvrir : " : "عرض الوثيقة الخاصة: "}
            {p.title}
          </a>
        </p>
      ))}
      <label>
        {fr ? "Numéro ou date de l’accord juridique" : "مرجع المراجعة القانونية التي تجيز الدمج"}
        <input name="legalReference" minLength={10} maxLength={500} required value={fields.legalReference} onChange={(e) => setFields({ ...fields, legalReference: e.target.value })} />
      </label>
      <label>
        {fr ? "Pourquoi c’est la même entreprise" : "تبرير التكرار ووحدة الكيان القانوني"}
        <textarea name="reason" minLength={10} maxLength={2000} required value={fields.reason} onChange={(e) => setFields({ ...fields, reason: e.target.value })} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirm" value="CONFIRMED" required />
        {fr
          ? "J’ai lu la preuve. Seule la fiche en double est rangée : aucun compte, contrat ou solde n’est déplacé."
          : "راجعت الإثبات وأطلب فقط أرشفة السجل المكرر غير المستخدم. لن يُنقل مستخدم أو عقد أو اشتراك أو رصيد."}
      </label>
      <Button disabled={pending}>{fr ? "Envoyer pour accord" : "إعداد الملف لاعتماد مستقل"}</Button>
      <Feedback state={state} locale={locale} />
    </form>
  );
}
export function MergeDecisionForm({ request, locale, keyValue }: { request: MergeRequest; locale: "fr" | "ar"; keyValue: string }) {
  const [state, action, pending] = useActionState(decideMerge, idle),
    [reason, setReason] = useState("");
  const fr = locale === "fr";
  return (
    <form action={action} className="grid">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      <input type="hidden" name="requestId" value={request.id} />
      <input type="hidden" name="requestHash" value={request.request_hash} />
      <label>
        {fr ? "Motif de votre décision" : "سبب القرار المستقل"}
        <textarea name="reason" required minLength={10} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirm" value="CONFIRMED" required />
        {fr ? "J’ai comparé les deux fiches et lu la preuve." : "راجعت الهويتين والإثبات القانوني وأؤكد النطاق المحدود لهذه العملية."}
      </label>
      <div className="flex flex-wrap gap-3">
        <Button name="accept" value="yes" disabled={pending}>
          {fr ? "Confirmer et ranger le doublon" : "اعتماد وأرشفة السجل المكرر"}
        </Button>
        <Button name="accept" value="no" variant="outline" disabled={pending}>
          {fr ? "Refuser" : "رفض"}
        </Button>
      </div>
      <Feedback state={state} locale={locale} />
    </form>
  );
}

export function MergeExceptionForm({ context, locale, keyValue }: { context: MergeContext; locale: "fr" | "ar"; keyValue: string }) {
  const [state, action, pending] = useActionState(recordMergeException, idle),
    [reason, setReason] = useState("");
  return (
    <form action={action} className="grid">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      <input type="hidden" name="source" value={context.source.id} />
      <input type="hidden" name="target" value={context.target.id} />
      <input type="hidden" name="contextHash" value={context.context_hash} />
      <label>
        {locale === "fr" ? "Pourquoi étudier ce cas à part" : "سبب المراجعة الاستثنائية المطلوب إعدادها"}
        <textarea name="reason" required minLength={10} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <Button disabled={pending}>{locale === "fr" ? "Demander une étude à part" : "فتح ملف استثنائي دون تنفيذ الدمج"}</Button>
      <Feedback state={state} locale={locale} />
    </form>
  );
}

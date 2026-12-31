"use client";
import { useActionState,useState,useId } from "react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { providerFinanceWorkflow,type WorkflowState } from "./workflow-actions";
export function FinanceDecisionForm({locale,operation,id,eventId,children,choices=false}:{locale:"fr"|"ar";operation:string;id?:string;eventId?:string;children?:React.ReactNode;choices?:boolean}){
 const field = useId();
  const amount = operation === "confirm" || operation === "review";
  const [key] = useState(()=>crypto.randomUUID());const[state,action,pending]=useActionState(providerFinanceWorkflow,{status:"idle"}as WorkflowState),ar=locale==="ar";return<form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="idempotencyKey" value={key} />
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {eventId ? <input type="hidden" name="eventId" value={eventId} /> : null}
      {children}
      {choices ? (
        <WorkspaceField id={`${field}-approved`} label={ar ? "القرار" : "Décision"} wide>
          <select id={`${field}-approved`} name="approved" required defaultValue="">
            <option value="" disabled>{ar ? "اختاروا" : "Choisir"}</option>
            <option value="yes">{amount ? (ar ? "المبلغ صحيح" : "Le montant est exact") : ar ? "تأكيد / اعتماد" : "Confirmer / approuver"}</option>
            <option value="no">{amount ? (ar ? "أعترض أو أرفض" : "Je conteste ou je refuse") : ar ? "اعتراض / رفض" : "Contester / refuser"}</option>
          </select>
        </WorkspaceField>
      ) : null}
      <WorkspaceField id={`${field}-reason`} label={ar ? "السبب والوثائق المراجعة" : "Motif et documents examinés"} hint={ar ? "10 أحرف على الأقل." : "10 caractères au minimum."} wide>
        <textarea id={`${field}-reason`} name="reason" required minLength={10} maxLength={2000} rows={3} aria-describedby={`${field}-reason-hint`} />
      </WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" className="client-cta" disabled={pending || state.status === "success"}>{pending ? (ar ? "جارٍ التسجيل…" : "Enregistrement…") : ar ? "تسجيل" : "Enregistrer"}</button>
        <p role={state.status === "error" ? "alert" : "status"}>
          {state.status === "success" ? (ar ? "تم التسجيل. أعيدوا تحميل الصفحة لرؤية الحالة الجديدة." : "C’est enregistré. Rechargez la page pour voir le nouvel état.")
            : state.status === "error" ? (ar ? "لم يُسجل شيء. تحققوا من دوركم ومن رمز التحقق ومن حالة الملف." : "Rien n’a été enregistré. Vérifiez votre rôle, votre code de vérification et l’état du dossier.") : ""}
        </p>
      </div>
    </form>;
}

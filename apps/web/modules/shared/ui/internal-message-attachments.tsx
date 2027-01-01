"use client";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Paperclip } from "lucide-react";
import { plural } from "@/modules/shared/lib/format/plural";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { z } from "zod";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { uploadInternalMessageAttachment } from "@/modules/shared/lib/internal-message-attachments/upload";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
const uuid=z.string().uuid(),fileSchema=z.object({file_id:uuid,upload_id:uuid,version:z.number().int().positive(),name:z.string(),media_type:z.string(),size_bytes:z.string(),upload_status:z.enum(["RESERVED","UPLOADED","BOUND"]),scan_status:z.enum(["PENDING","CLEAN","REJECTED","ERROR"]),expired:z.boolean()}),draftSchema=z.object({id:uuid,body:z.string(),row_version:z.number().int().positive(),status:z.enum(["DRAFT","SENT","CANCELLED"]),created_label:z.string(),files:z.array(fileSchema),file_versions:z.array(z.object({file_id:uuid,version:z.number().int(),name:z.string(),scan_status:z.string(),current:z.boolean()})),versions:z.array(z.object({version:z.number(),body:z.string(),created_at:z.string()}))}),payloadSchema=z.object({attachments_allowed:z.boolean(),drafts:z.array(draftSchema),has_more:z.boolean()});
type Props={threadId:string;senderOrganizationId:string;locale:Locale};
type QueuedFile={id:string;file:File;fileId?:string};
export function InternalMessageAttachments(props:Props){return <AttachmentDraftWorkspace key={`${props.threadId}:${props.senderOrganizationId}`} {...props}/>;}
function AttachmentDraftWorkspace({threadId,senderOrganizationId,locale}:Props){
 const router=useRouter(),tr=useCallback((fr:string,ar:string)=>locale==="ar"?ar:fr,[locale]);
 const [data,setData]=useState<z.infer<typeof payloadSchema>|null>(null),[page,setPage]=useState(1),[body,setBody]=useState(""),[editor,setEditor]=useState<{id:string;version:number}|null>(null),[files,setFiles]=useState<QueuedFile[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");const initialKey=useRef<string|null>(null);
 const load=useCallback(async()=>{try{const response=await getSupabaseBrowserClient().rpc("get_internal_message_attachment_drafts_v1",{p_thread_id:threadId,p_sender_organization_id:senderOrganizationId,p_page:page}),parsed=payloadSchema.safeParse(response.data);return !response.error&&parsed.success?parsed.data:null;}catch{return null;}},[threadId,senderOrganizationId,page]);
 useEffect(()=>{let active=true;void load().then(result=>{if(active)setData(result);});return()=>{active=false;};},[load]);
 const pendingScan=Boolean(data?.drafts.some(d=>d.files.some(f=>f.upload_status==="UPLOADED"&&f.scan_status==="PENDING")));
 useEffect(()=>{if(!pendingScan)return;let active=true;const timer=setInterval(()=>{if(document.visibilityState!=="hidden")void load().then(result=>{if(active&&result)setData(result);});},8000);return()=>{active=false;clearInterval(timer);};},[load,pendingScan]);
 const current=data?.drafts.find(d=>d.id===editor?.id),changed=Boolean(current&&editor&&current.row_version!==editor.version),ready=Boolean(current&&!changed&&current.body===body&&(!current.files.length||data?.attachments_allowed)&&current.files.every(f=>f.scan_status==="CLEAN"&&f.upload_status==="UPLOADED"));
 async function refresh(){const result=await load();if(result)setData(result);else setError(tr("Lecture indisponible ; aucun envoi n’est confirmé.","القراءة غير متاحة؛ لم يؤكد أي إرسال."));return result;}
 function explain(code:string){return code==="CONFLICT"?tr("Ce brouillon a été modifié ailleurs. Copiez votre texte, puis reprenez le brouillon.","تغيرت هذه المسودة في مكان آخر. انسخوا نصكم ثم استأنفوا المسودة."):code==="INVALID_FILE"?tr("Fichier refusé : PDF, JPEG, PNG ou texte, 10 Mo au maximum.","ملف مرفوض: PDF أو JPEG أو PNG أو نص، 10 ميغابايت كحد أقصى."):tr("L’opération n’a pas abouti. Actualisez, puis réessayez.","لم تكتمل العملية. حدثوا الصفحة ثم أعيدوا المحاولة.");}
 async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(busy||!body.trim())return;setBusy(true);setError("");setNotice("");try{
  initialKey.current??=crypto.randomUUID();const c=getSupabaseBrowserClient(),saved=await c.rpc("save_internal_message_draft_v1",{p_thread_id:threadId,p_sender_organization_id:senderOrganizationId,p_body:body,p_idempotency_key:initialKey.current,p_draft_id:editor?.id??null,p_expected_row_version:editor?.version??null}),parsed=z.object({outcome:z.literal("INTERNAL_MESSAGE_DRAFT_SAVED"),draft_id:uuid,row_version:z.number().int().positive()}).safeParse(saved.data);
  if(saved.error||!parsed.success){setError(explain((saved.error?.code==="40001" || saved.error?.code === "PT409")?"CONFLICT":"SAVE_FAILED"));await refresh();return;}
  let version=parsed.data.row_version;const draftId=parsed.data.draft_id;setEditor({id:draftId,version});
  for(const item of files){const result=await uploadInternalMessageAttachment(c,{draftId,expectedRowVersion:version,file:item.file,idempotencyKey:item.id,...(item.fileId === undefined ? {} : {fileId:item.fileId})});if(!result.ok){setError(explain(result.code));await refresh();return;}version=result.rowVersion;setEditor({id:draftId,version});setFiles(queued=>queued.filter(f=>f.id!==item.id));}
  await refresh();setNotice(tr("Brouillon enregistré, message pas encore envoyé. Nous contrôlons vos fichiers.","حفظت المسودة ولم ترسل الرسالة بعد. نفحص ملفاتكم."));
 }catch{setError(explain("CONNECTION_INTERRUPTED"));}finally{setBusy(false);}}
 async function finalize(){if(!editor||!ready||busy)return;setBusy(true);setError("");setNotice("");try{const r=await getSupabaseBrowserClient().rpc("finalize_internal_message_draft_v1",{p_draft_id:editor.id,p_expected_row_version:editor.version});if(r.error||r.data?.outcome!=="INTERNAL_MESSAGE_SENT"){setError(explain((r.error?.code==="40001" || r.error?.code === "PT409")?"CONFLICT":"SEND_UNCONFIRMED"));await refresh();return;}setNotice(tr("Message envoyé avec ses fichiers.","أرسلت الرسالة مع ملفاتها."));setEditor(null);setBody("");setFiles([]);initialKey.current=null;await refresh();router.refresh();}catch{setError(tr("Connexion interrompue : vérifiez la conversation avant toute nouvelle tentative. Le brouillon permet de reprendre sans doubler le message.","انقطع الاتصال: تحقق من المحادثة قبل المحاولة مجددا. تتيح المسودة الاستئناف دون تكرار الرسالة."));}finally{setBusy(false);}}
 async function remove(fileId:string){if(!editor||busy)return;setBusy(true);setError("");try{const r=await getSupabaseBrowserClient().rpc("remove_internal_message_draft_file_v1",{p_draft_id:editor.id,p_file_id:fileId,p_expected_row_version:editor.version});if(r.error||r.data?.outcome!=="INTERNAL_MESSAGE_DRAFT_FILE_REMOVED"){setError(explain((r.error?.code==="40001" || r.error?.code === "PT409")?"CONFLICT":"REMOVE_FAILED"));return;}setEditor({...editor,version:r.data.row_version});await refresh();}catch{setError(explain("REMOVE_FAILED"));}finally{setBusy(false);}}
 async function cancel(){if(!editor||busy)return;setBusy(true);setError("");try{const r=await getSupabaseBrowserClient().rpc("cancel_internal_message_draft_v1",{p_draft_id:editor.id,p_expected_row_version:editor.version});if(r.error||r.data?.outcome!=="INTERNAL_MESSAGE_DRAFT_CANCELLED"){setError(explain("CONFLICT"));return;}setEditor(null);setBody("");setFiles([]);initialKey.current=null;await refresh();setNotice(tr("Brouillon supprimé.","حذفت المسودة."));}catch{setError(explain("CANCEL_FAILED"));}finally{setBusy(false);}}
 function exportText(){const url=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"})),anchor=document.createElement("a");anchor.href=url;anchor.download="brouillon-message-prive.txt";anchor.click();URL.revokeObjectURL(url);}
 const scan=(status:string)=>status==="CLEAN"?tr("Analyse saine","فحص سليم"):status==="REJECTED"?tr("Fichier rejeté : ne sera pas envoyé","ملف مرفوض: لن يرسل"):status==="ERROR"?tr("Analyse en échec : remplacer la pièce","فشل الفحص: استبدل المرفق"):tr("Analyse en attente","الفحص معلق");
  const accept = "application/pdf,image/jpeg,image/png,text/plain";
  const startNew = () => {
    setEditor(null);
    setBody("");
    setFiles([]);
    initialKey.current = null;
    setNotice("");
  };
  return (
    <section className="ws-panel" aria-labelledby={`${senderOrganizationId}-attachments-title`}>
      <WorkspaceHeading
        id={`${senderOrganizationId}-attachments-title`}
        Icon={Paperclip}
        title={tr("Message avec pièces jointes", "رسالة بمرفقات")}
        detail={tr("1. Écrivez et joignez vos fichiers. 2. Nous les contrôlons. 3. Vous envoyez.", "1. اكتبوا وأرفقوا ملفاتكم. 2. نفحصها. 3. ترسلون.")}
      />
      {data && !data.attachments_allowed ? (
        <p role="status" className="client-access-note">
          {tr("Préparez vos fichiers dès maintenant : ils partiront une fois le prestataire choisi. Un message sans fichier part tout de suite.", "جهزوا ملفاتكم الآن: ترسل بعد اختيار مقدم الخدمة. الرسالة بدون ملف ترسل فورا.")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="ws-form__status">
          {error}
        </p>
      ) : null}
      <p role="status" aria-live="polite" className="ws-form__status">
        {notice}
      </p>
      {!data ? (
        <p className="client-access-note">{tr("Chargement de vos brouillons…", "جار تحميل مسوداتكم…")}</p>
      ) : (
        <>
          {data.drafts.length ? (
            <ul className="ws-lines ws-lines--list">
              {data.drafts.map((d) => (
                <li key={d.id}>
                  <span>
                    {d.body.slice(0, 80)}
                    <small>
                      {d.created_label}
                      {d.files.length ? ` · ${plural(d.files.length, locale, { one: "{n} fichier", other: "{n} fichiers" }, { one: "ملف واحد", two: "ملفان", few: "{n} ملفات", other: "{n} ملفا" })}` : ""}
                    </small>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    className="client-ghost-link"
                    onClick={() => {
                      setEditor({ id: d.id, version: d.row_version });
                      setBody(d.body);
                      setError("");
                      setNotice("");
                    }}
                  >
                    {tr("Reprendre", "استئناف")}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {page > 1 || data.has_more ? (
            <div className="ws-actions">
              {page > 1 ? (
                <button type="button" disabled={busy} className="client-ghost-link" onClick={() => setPage((p) => p - 1)}>
                  {tr("Brouillons plus récents", "مسودات أحدث")}
                </button>
              ) : null}
              {data.has_more ? (
                <button type="button" disabled={busy} className="client-ghost-link" onClick={() => setPage((p) => p + 1)}>
                  {tr("Brouillons plus anciens", "مسودات أقدم")}
                </button>
              ) : null}
            </div>
          ) : null}
          <form className="ws-form" onSubmit={(e) => void save(e)}>
            <WorkspaceField id={`${senderOrganizationId}-draft-body`} label={tr("Votre message", "رسالتكم")} wide>
              <textarea id={`${senderOrganizationId}-draft-body`} rows={3} minLength={1} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} required />
            </WorkspaceField>
            <WorkspaceField id={`${senderOrganizationId}-draft-files`} label={tr("Fichiers à joindre", "الملفات المرفقة")} hint={tr("5 au maximum : PDF, JPEG, PNG ou texte, 10 Mo chacun.", "5 كحد أقصى: PDF أو JPEG أو PNG أو نص، 10 ميغابايت لكل ملف.")} wide>
              <input
                id={`${senderOrganizationId}-draft-files`}
                aria-describedby={`${senderOrganizationId}-draft-files-hint`}
                type="file"
                accept={accept}
                multiple
                disabled={busy}
                onChange={(e) => {
                  const selected = Array.from(e.target.files ?? []);
                  if (selected.length + (current?.files.length ?? 0) > 5) {
                    setError(tr("Cinq fichiers au maximum.", "خمسة ملفات كحد أقصى."));
                    return;
                  }
                  setFiles(selected.map((file) => ({ id: crypto.randomUUID(), file })));
                }}
              />
            </WorkspaceField>
            {files.length ? (
              <ul className="ws-lines ws-lines--list ws-form__wide">
                {files.map((f) => (
                  <li key={f.id}>
                    <span>
                      {f.file.name}
                      {f.fileId ? <small>{tr("Remplace le fichier précédent", "يعوض الملف السابق")}</small> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="ws-form__foot">
              <button disabled={busy || changed} className="client-ghost-link">
                {tr("Enregistrer et joindre les fichiers", "حفظ وإرفاق الملفات")}
              </button>
              {editor ? (
                <button type="button" className="client-ghost-link" disabled={busy} onClick={startNew}>
                  {tr("Commencer un autre message", "بدء رسالة أخرى")}
                </button>
              ) : null}
            </div>
          </form>
          {changed ? (
            <>
              <p role="alert" className="ws-form__status">
                {explain("CONFLICT")}
              </p>
              <button type="button" className="client-ghost-link" onClick={exportText}>
                {tr("Télécharger mon texte", "تنزيل نصي")}
              </button>
            </>
          ) : null}
          {current ? (
            <>
              {current.files.length ? (
                <ul className="ws-lines ws-lines--list">
                  {current.files.map((f) => (
                    <li key={f.file_id}>
                      <span>
                        {f.name}
                        <small>{f.upload_status === "RESERVED" ? tr("Envoi interrompu : choisissez à nouveau le fichier.", "توقف الإرسال: أعيدوا اختيار الملف.") : scan(f.scan_status)}</small>
                      </span>
                      <span className="ws-actions">
                        <label className="client-ghost-link">
                          {tr("Remplacer", "تعويض")}
                          <input
                            className="sr-only"
                            type="file"
                            accept={accept}
                            disabled={busy || changed}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) setFiles([{ id: crypto.randomUUID(), file, fileId: f.file_id }]);
                            }}
                          />
                        </label>
                        <button type="button" disabled={busy || changed} className="client-ghost-link" onClick={() => void remove(f.file_id)}>
                          {tr("Retirer", "إزالة")}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {current.versions.length > 1 || current.file_versions.some((f) => !f.current) ? (
                <details className="ws-more">
                  <summary>{tr("Versions précédentes", "النسخ السابقة")}</summary>
                  <ol className="ws-lines ws-lines--list">
                    {current.versions.map((v) => (
                      <li key={v.version}>
                        <span className="whitespace-pre-wrap">
                          {v.body}
                          <small>
                            {tr("Texte, version", "النص، النسخة")} {v.version}
                          </small>
                        </span>
                      </li>
                    ))}
                    {current.file_versions
                      .filter((f) => !f.current)
                      .map((f) => (
                        <li key={`${f.file_id}:${f.version}`}>
                          <span>
                            {f.name}
                            <small>{tr("Ancien fichier, il ne sera pas envoyé", "ملف سابق، لن يرسل")}</small>
                          </span>
                        </li>
                      ))}
                  </ol>
                </details>
              ) : null}
              {current.body !== body ? <p className="client-access-note">{tr("Enregistrez d’abord vos changements.", "احفظوا تغييراتكم أولا.")}</p> : null}
              <div className="ws-actions">
                <button className="client-cta" type="button" disabled={busy || !ready} onClick={() => void finalize()}>
                  {tr("Envoyer le message et ses fichiers", "إرسال الرسالة وملفاتها")}
                </button>
                <button type="button" disabled={busy} className="client-ghost-link" onClick={() => void refresh()}>
                  {tr("Actualiser", "تحديث")}
                </button>
                <button className="client-ghost-link" type="button" disabled={busy || changed} onClick={() => void cancel()}>
                  {tr("Supprimer ce brouillon", "حذف هذه المسودة")}
                </button>
              </div>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Files received with a message: a link when the file is ready, one plain reason when it is not. */
export function MessageAttachments({
  attachments,
  locale,
}: {
  attachments: Array<{ id: string; name: string; mime_type?: string; size_bytes?: number; scan_status: string; download_ready: boolean }>;
  locale: Locale;
}) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return attachments.length ? (
    <ul className="ws-actions">
      {attachments.map((a) => (
        <li key={a.id}>
          {a.download_ready ? (
            <a className="client-ghost-link" href={`/api/internal-messages/attachments/${a.id}`}>
              {tr("Télécharger", "تنزيل")} {a.name}
            </a>
          ) : (
            <span className="client-access-note">
              {a.name} : {a.scan_status === "REJECTED" ? tr("fichier refusé", "ملف مرفوض") : a.scan_status === "PENDING" ? tr("contrôle en cours", "الفحص جار") : tr("fichier pas encore disponible", "الملف غير متاح بعد")}
            </span>
          )}
        </li>
      ))}
    </ul>
  ) : null;
}

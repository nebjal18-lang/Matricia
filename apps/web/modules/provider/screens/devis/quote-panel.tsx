"use client";
import { useWizard,WizardActions,WizardProgress,WizardStep } from "@/modules/shared/ui/wizard";

import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { quoteDraftFields,restoreQuoteDraft,saveQuoteDraft,createDraftAutosaver,type QuoteLine,type QuoteOption,type QuoteAttachment,type StoredQuoteDraft } from "./local-draft";
import { Fragment,useActionState,useEffect,useRef,useState,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";
import { quoteUnitCodes,quoteUnitLabel } from "@/modules/provider/data/quotes/units";
import { moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import { formatBasisPointsExact,isTaxRuleApplicable,taxRulesForCategory,vatRegimeOn,type ProviderQuoteDashboard,type ProviderQuoteIdentityReview } from "@/modules/provider/data/quotes/model";
import { decideInvitation,saveQuoteRevision,submitQuote,reopenQuoteIdentity,type QuoteActionState } from "./actions";
import type { ProviderQuoteMessages } from "./messages";
import { QuoteAttachmentFields } from "./quote-attachments";
import { SelectedQuoteIdentityReconfirmation } from "./identity-reconfirmation";
import { QuoteDraftAssist } from "./quote-draft-assist";
import type { QuotePrefill } from "./prefill";
import { rotateRevisionIdentity,rotateSubmitIdentity } from "./operation-identity";

const idle: QuoteActionState = { status: "idle" };
const draftFieldNames=quoteDraftFields;
const emptyLine = (key: number): QuoteLine => ({ key, label:"", quantity:"1", unitCode:"FORFAIT", unitPrice:"", taxRuleVersionId:"", itemKind:"ONE_TIME", recurrenceInterval:"" });

function Feedback({ state, m }: { state: QuoteActionState; m: ProviderQuoteMessages }) {
  const label = state.status === "success" ? m.success : state.status === "error" ? (state.reason === "VALIDATION" ? m.validation : state.reason === "FORBIDDEN" ? m.forbidden : state.reason==="CONFLICT"?m.conflict:state.reason==="IDENTITY_REQUIRED"?m.identityRequired:state.reason==="ATTACHMENT_UNAVAILABLE"?m.attachmentsUnavailable:state.reason==="VAT_STATUS_CHANGED"?m.vatChanged:state.reason==="VAT_STATUS_BLOCKED"?m.vatBlocked:m.failed) : "";
  return <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-primary"}>{label}</p>;
}
const Field = ({ label, name, children }: { label: string; name: string; children: ReactNode }) => <div className="grid min-w-0 gap-2"><label htmlFor={name} className="break-words text-sm font-medium">{label}</label>{children}</div>;

export function InvitationDecisionForm({ item, locale, m, identity }: { item:ProviderQuoteDashboard["invitations"][number];locale:"fr"|"ar";m:ProviderQuoteMessages;identity:{decision:string;correlation:string} }) {
  const [state, action, pending] = useActionState(decideInvitation, idle);
  return <form action={action} className="grid min-w-0 gap-3"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="invitationId" value={item.id}/><input type="hidden" name="rowVersion" value={item.rowVersion}/><input type="hidden" name="idempotencyKey" value={identity.decision}/><input type="hidden" name="correlationId" value={identity.correlation}/><Field label={locale === "ar" ? "السبب — إذا رفضتم" : "Motif — à remplir si vous refusez"} name={`reason-${item.id}`}><Input id={`reason-${item.id}`} name="reason" maxLength={500}/></Field><div className="flex flex-col gap-2 sm:flex-row"><Button name="decision" value="ACCEPT" disabled={pending} className="min-h-11 flex-1">{m.accept}</Button><Button name="decision" value="DECLINE" disabled={pending} variant="outline" className="min-h-11 flex-1">{m.decline}</Button></div><Feedback state={state} m={m}/></form>;
}


function QuoteForm({ item, taxRules, exemptionRules, vat, organizationId, locale, m, identity, prefill }: { item:ProviderQuoteDashboard["invitations"][number];taxRules:ProviderQuoteDashboard["taxRules"];exemptionRules:ProviderQuoteDashboard["taxRules"];vat?:ProviderQuoteDashboard["vat"];organizationId:string;locale:"fr"|"ar";m:ProviderQuoteMessages;identity:{revision:string;correlation:string};prefill?:QuotePrefill|undefined }) {
  const router=useRouter();
  const [state, action, pending] = useActionState(saveQuoteRevision, idle);
  const [score, setScore] = useState(0), [formValid, setFormValid] = useState(false), [effectiveOn, setEffectiveOn] = useState(prefill?.proposedStartDate??""), [draftStatus, setDraftStatus] = useState<""|"saved"|"restored"|"failed"|"conflict">("");
  const [operationIdentity, setOperationIdentity] = useState(identity);
  const baseVersionId=item.quote?.currentVersionId??null;
  const recoveredDraft=useRef<StoredQuoteDraft|null>(null),saveLocalRef=useRef<()=>void>(()=>{});
  const autosaverRef=useRef<ReturnType<typeof createDraftAutosaver>|null>(null);
  const initialLines:QuoteLine[]=prefill?.lines.length?prefill.lines.map((line,index)=>({key:index+1,...line})):[emptyLine(1)];
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>(()=>initialLines), counter = useRef(initialLines.length), formRef = useRef<HTMLFormElement>(null);
  const [quoteOptions,setQuoteOptions] = useState<QuoteOption[]>(()=>prefill?.options?.map((option,index)=>({key:index+1,...option}))??[]);
  const [quoteAttachments,setQuoteAttachments] = useState<QuoteAttachment[]>(()=>prefill?.attachments?.map(({documentVersionId,title})=>({documentVersionId,title}))??[]);
  const optionCounter=useRef(quoteOptions.length);
  const draftKey = `matricia:provider-quote-draft:v1:${organizationId}:${item.id}`;
  const vatRegime = vatRegimeOn(vat, effectiveOn);
  const applicableRules = (vatRegime === "EXEMPT" ? exemptionRules : vatRegime === "EXPIRED" ? [] : taxRules).filter((rule) => isTaxRuleApplicable(rule, effectiveOn));
  // The category is a code: shown only when two rules in force carry the same rate.
  const taxRuleLabel = (rule: ProviderQuoteDashboard["taxRules"][number]) => `${locale === "ar" ? "الضريبة" : "TVA"} ${formatBasisPointsExact(rule.rateBasisPoints)} %${applicableRules.filter((other) => other.rateBasisPoints === rule.rateBasisPoints).length > 1 ? ` · ${rule.category}` : ""}`;
  const vatStatusHref = `/${locale}/sous-traitant/statut-tva?organizationId=${encodeURIComponent(organizationId)}`;
  const recompute = () => {
    const form = formRef.current; if (!form) return;
    const required = Array.from(form.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>("[required]"));
    const valid = required.filter((control) => control.value.trim() !== "" && control.checkValidity()).length;
    setScore(required.length ? Math.round(valid * 10000 / required.length) : 0);
    setFormValid(required.length > 0 && valid === required.length);
    setEffectiveOn(String(new FormData(form).get("proposedStartDate") ?? ""));
  };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(draftKey); if (!raw || raw.length > 100_000) return;
        const restored=restoreQuoteDraft(raw,baseVersionId);if(!("draft"in restored)){setDraftStatus("failed");return;}
        recoveredDraft.current=restored.draft;if(restored.status==="conflict"){setDraftStatus("conflict");return;}
        const parsed=restored.draft;counter.current = Math.max(...parsed.lines.map((line) => line.key), 1); setQuoteLines(parsed.lines); setQuoteOptions(parsed.options??[]); setQuoteAttachments(parsed.attachments??[]); optionCounter.current=Math.max(...(parsed.options??[]).map(option=>option.key),0); setOperationIdentity(parsed.operation);
        window.setTimeout(() => { const form = formRef.current; if (!form) return; for (const name of draftFieldNames) { const control = form.elements.namedItem(name); if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) control.value = parsed.fields[name] ?? ""; } recompute(); setDraftStatus("restored"); }, 0);
      } catch { setDraftStatus("failed"); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey,baseVersionId]);
  useEffect(()=>{if(state.status!=="success")return;try{sessionStorage.removeItem(draftKey);}catch{/* The server version was saved; local cleanup can be retried. */}const timer=window.setTimeout(()=>setOperationIdentity(rotateRevisionIdentity()),0);router.refresh();return()=>window.clearTimeout(timer);},[draftKey,state.status,router]);
  useEffect(() => { window.setTimeout(recompute, 0); }, [quoteLines,quoteOptions,quoteAttachments]);
  const updateLine = (key:number, patch:Partial<QuoteLine>) => {setQuoteLines((current) => current.map((line) => line.key === key ? { ...line, ...patch } : line));scheduleAutosave();};
  const moveLine = (index:number, delta:number) => {setQuoteLines((current) => { const target=index+delta;if(target<0||target>=current.length)return current;const next=[...current];[next[index],next[target]]=[next[target]!,next[index]!];return next; });scheduleAutosave();};
  const saveLocal = () => {
    const form = formRef.current; if (!form||draftStatus==="conflict") return;
    try {
      const data = new FormData(form), fields = Object.fromEntries(draftFieldNames.map((name) => [name, String(data.get(name) ?? "")]));
      setDraftStatus(saveQuoteDraft(sessionStorage,draftKey,{version:3,expiresAt:Date.now()+7*24*60*60*1000,baseVersionId,fields,lines:quoteLines,options:quoteOptions,attachments:quoteAttachments,operation:operationIdentity}));
    } catch { setDraftStatus("failed"); }
  };
  useEffect(()=>{saveLocalRef.current=saveLocal;});
  const scheduleAutosave=()=>autosaverRef.current?.schedule();
  useEffect(()=>{const autosaver=createDraftAutosaver(()=>saveLocalRef.current());autosaverRef.current=autosaver;window.addEventListener("pagehide",autosaver.flush);return()=>{window.removeEventListener("pagehide",autosaver.flush);autosaver.cancel();autosaverRef.current=null;};},[]);
  const exportRecovered=()=>{if(!recoveredDraft.current)return;const raw=JSON.stringify(recoveredDraft.current,null,2),url=URL.createObjectURL(new Blob([raw],{type:"application/json"})),link=document.createElement("a");link.href=url;link.download="brouillon-devis-local.json";link.click();URL.revokeObjectURL(url);};
  const wizard=useWizard(4),wizardLabels={stepsLabel:locale==="ar"?"خطوات العرض":"Étapes du devis",stepOf:locale==="ar"?"الخطوة {current} من {total}":"Étape {current} sur {total}",previous:locale==="ar"?"السابق":"Précédent",next:locale==="ar"?"التالي":"Suivant"},wizardTitles=locale==="ar"?["العرض","الشروط","الأسعار","المرفقات والإرسال"]:["Offre","Conditions","Prix","Pièces et envoi"];
  return <form ref={formRef} action={action} onInput={()=>{recompute();scheduleAutosave();}} onSubmit={()=>autosaverRef.current?.flush()} className="grid min-w-0 gap-4"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="rfqProviderId" value={item.id}/><input type="hidden" name="currency" value={item.currency}/><input type="hidden" name="expectedCurrentVersionId" value={baseVersionId??""}/><input type="hidden" name="idempotencyKey" value={operationIdentity.revision}/><input type="hidden" name="correlationId" value={operationIdentity.correlation}/>
    <p className="client-access-note">{m.draftNotice}</p>
    {draftStatus==="conflict"?<div role="alert"><p>{locale==="ar"?"يوجد مسوّدة محلية مبنية على نسخة سابقة. لم يُستبدل بها محتوى الخادم، ولا يمكن إرسالها دون مراجعة.":"Un brouillon local repose sur une ancienne version. Le contenu serveur est préservé ; l’enregistrement est bloqué jusqu’à votre revue."}</p><Button type="button" onClick={exportRecovered}>{locale==="ar"?"حفظ نسخة من المسودة":"Exporter le brouillon conservé"}</Button><Button type="button" variant="outline" onClick={()=>{try{sessionStorage.removeItem(draftKey);window.location.reload();}catch{setDraftStatus("failed");}}}>{locale==="ar"?"حذف المسودة المحلية وإعادة تحميل النسخة الحالية":"Supprimer ce brouillon local et recharger la version actuelle"}</Button></div>:null}
    <div><div className="flex justify-between gap-3 text-sm font-medium"><span>{m.completeness}</span><output>{Math.floor(score/100)}%</output></div><progress className="mt-2 h-2 w-full" max={10000} value={score} aria-label={m.completeness}/></div>
    {item.quote?.currentVersionId?null:<QuoteDraftAssist formRef={formRef} description={item.description} regionLabel={item.regionCode?moroccoRegionName(item.regionCode,locale):null} locale={locale} onApplied={()=>{recompute();scheduleAutosave();}}/>}
    <WizardProgress labels={wizardLabels} titles={wizardTitles} step={wizard.step} onSelect={wizard.goTo}/>
    <WizardStep index={0} step={wizard.step} title={wizardTitles[0]}>
    <Field label={m.solution} name={`solution-${item.id}`}><Textarea id={`solution-${item.id}`} name="solution" defaultValue={prefill?.solution} required minLength={3}/></Field><Field label={m.deliverables} name={`deliverables-${item.id}`}><Textarea id={`deliverables-${item.id}`} name="deliverables" defaultValue={prefill?.deliverables} required/></Field>
    <div className="grid min-w-0 gap-4 md:grid-cols-3"><Field label={m.inclusions} name={`inclusions-${item.id}`}><Textarea id={`inclusions-${item.id}`} name="inclusions" defaultValue={prefill?.inclusions}/></Field><Field label={m.exclusions} name={`exclusions-${item.id}`}><Textarea id={`exclusions-${item.id}`} name="exclusions" defaultValue={prefill?.exclusions}/></Field><Field label={m.prerequisites} name={`prerequisites-${item.id}`}><Textarea id={`prerequisites-${item.id}`} name="prerequisites" defaultValue={prefill?.prerequisites}/></Field></div>
    </WizardStep>
    <WizardStep index={1} step={wizard.step} title={wizardTitles[1]}>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2"><Field label={locale==="ar"?"شروط الدفع":"Modalités de paiement"} name={`payment-${item.id}`}><Textarea id={`payment-${item.id}`} name="paymentTerms" defaultValue={prefill?.paymentTerms} minLength={3} maxLength={2000} required dir="auto"/></Field><Field label={locale==="ar"?"الصيانة والمتابعة المشمولة (إن وجدت)":"Maintenance et suivi inclus (le cas échéant)"} name={`maintenance-${item.id}`}><Textarea id={`maintenance-${item.id}`} name="maintenanceTerms" defaultValue={prefill?.maintenanceTerms} maxLength={2000} dir="auto"/></Field></div>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2"><Field label={m.warranty} name={`warranty-${item.id}`}><Input id={`warranty-${item.id}`} name="warranty" defaultValue={prefill?.warranty} required minLength={3}/></Field><Field label={m.corrections} name={`corrections-${item.id}`}><Input id={`corrections-${item.id}`} name="correctionTerms" defaultValue={prefill?.correctionTerms} required minLength={3}/></Field><Field label={m.start} name={`start-${item.id}`}><Input id={`start-${item.id}`} name="proposedStartDate" defaultValue={prefill?.proposedStartDate} type="date" required/></Field><Field label={m.duration} name={`duration-${item.id}`}><Input id={`duration-${item.id}`} name="durationDays" defaultValue={prefill?.durationDays} type="number" min={1} max={3650} required/></Field><Field label={m.validUntil} name={`valid-${item.id}`}><Input id={`valid-${item.id}`} name="validUntil" defaultValue={prefill?.validUntil} type="datetime-local" required/></Field></div>
    </WizardStep>
    <WizardStep index={2} step={wizard.step} title={wizardTitles[2]}>
    <fieldset className="min-w-0 space-y-3 rounded-xl bg-muted/50 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><legend className="text-lg font-semibold">{m.priceLines}</legend><Button type="button" variant="outline" className="min-h-11" onClick={() => { counter.current += 1; setQuoteLines((current) => [...current, emptyLine(counter.current)]);scheduleAutosave(); }}>{m.addLine}</Button></div>
      {quoteLines.map((line,index) => <div key={line.key} className="grid min-w-0 gap-3 rounded-lg border bg-background p-3 sm:grid-cols-2 lg:grid-cols-4"><Field label={`${m.line} ${index+1}`} name={`line-${item.id}-${line.key}`}><Input id={`line-${item.id}-${line.key}`} name="lineLabel" value={line.label} onChange={(event)=>updateLine(line.key,{label:event.target.value})} required/></Field><Field label={m.quantity} name={`quantity-${item.id}-${line.key}`}><Input id={`quantity-${item.id}-${line.key}`} name="quantity" value={line.quantity} onChange={(event)=>updateLine(line.key,{quantity:event.target.value})} inputMode="decimal" dir="ltr" pattern="\d{1,14}(?:\.\d{1,4})?" required/></Field><Field label={m.unit} name={`unit-${item.id}-${line.key}`}><select id={`unit-${item.id}-${line.key}`} name="unitCode" value={line.unitCode} onChange={(event)=>updateLine(line.key,{unitCode:event.target.value})} required className="min-h-11 w-full min-w-0 rounded-md border bg-background px-3"><option value="">—</option>{[...new Set([...quoteUnitCodes,...(line.unitCode?[line.unitCode]:[])])].map((code)=><option key={code} value={code}>{quoteUnitLabel(code,locale)}</option>)}</select></Field><Field label={`${m.unitPrice} (${item.currency})`} name={`price-${item.id}-${line.key}`}><Input id={`price-${item.id}-${line.key}`} name="unitPrice" value={line.unitPrice} onChange={(event)=>updateLine(line.key,{unitPrice:event.target.value})} inputMode="decimal" dir="ltr" aria-describedby={`price-help-${item.id}`} required/></Field><Field label={m.tax} name={`tax-${item.id}-${line.key}`}><select id={`tax-${item.id}-${line.key}`} name="taxRuleVersionId" value={line.taxRuleVersionId} onChange={(event)=>updateLine(line.key,{taxRuleVersionId:event.target.value})} required className="min-h-11 w-full min-w-0 max-w-full rounded-md border bg-background px-3"><option value="">—</option>{applicableRules.map((rule)=><option key={rule.id} value={rule.id}>{taxRuleLabel(rule)}</option>)}</select></Field><Field label={m.kind} name={`kind-${item.id}-${line.key}`}><select id={`kind-${item.id}-${line.key}`} name="itemKind" value={line.itemKind} onChange={(event)=>updateLine(line.key,{itemKind:event.target.value as QuoteLine["itemKind"],recurrenceInterval:event.target.value === "ONE_TIME" ? "" : line.recurrenceInterval})} className="min-h-11 w-full rounded-md border bg-background px-3"><option value="ONE_TIME">{m.oneTime}</option><option value="RECURRING">{m.recurring}</option></select></Field><Field label={m.interval} name={`interval-${item.id}-${line.key}`}>{line.itemKind === "ONE_TIME" ? <input type="hidden" name="recurrenceInterval" value=""/> : null}<select id={`interval-${item.id}-${line.key}`} name="recurrenceInterval" value={line.recurrenceInterval} onChange={(event)=>updateLine(line.key,{recurrenceInterval:event.target.value as QuoteLine["recurrenceInterval"]})} required={line.itemKind === "RECURRING"} disabled={line.itemKind !== "RECURRING"} className="min-h-11 w-full rounded-md border bg-background px-3"><option value="">—</option><option value="MONTH">{m.month}</option><option value="QUARTER">{m.quarter}</option><option value="YEAR">{m.year}</option></select></Field><div className="flex flex-wrap items-end gap-2"><Button type="button" variant="outline" className="min-h-11" disabled={index===0} onClick={()=>moveLine(index,-1)} aria-label={`${m.moveUp} ${index+1}`}>↑</Button><Button type="button" variant="outline" className="min-h-11" disabled={index===quoteLines.length-1} onClick={()=>moveLine(index,1)} aria-label={`${m.moveDown} ${index+1}`}>↓</Button><Button type="button" variant="outline" className="min-h-11" disabled={quoteLines.length===1} onClick={()=>{setQuoteLines((current)=>current.filter((value)=>value.key!==line.key));scheduleAutosave();}}>{m.removeLine}</Button></div></div>)}
      <p id={`price-help-${item.id}`} className="text-sm text-muted-foreground">{m.priceHelp}</p>
    </fieldset>
    <fieldset className="grid min-w-0 gap-3 rounded-xl border p-3"><legend className="px-2 font-semibold">{locale==="ar"?"خيارات إضافية غير مشمولة في الإجمالي":"Options supplémentaires hors total de base"}</legend>
      <p>{locale==="ar"?"تُسعّر الخيارات دون الضريبة وخارج الإجمالي الأساسي. يتطلب إدراج خيار نسخة جديدة ببنود محسوبة الضريبة قبل الاختيار.":"Ces options sont chiffrées hors taxes, séparément du total de base. Leur intégration au périmètre nécessite une nouvelle version avec des lignes fiscalisées avant sélection."}</p>
      {prefill?.options?.length&&prefill.optionPriceBasis!=="EXCLUDING_TAX"?<label className="flex min-h-11 items-start gap-3"><input type="checkbox" name="confirmHistoricalOptionBasis" value="yes" required/><span>{locale==="ar"?"لم تُثبت القاعدة الضريبية للخيارات السابقة. راجعتُ وعدلتُ المبالغ أدناه وأؤكد أنها دون الضريبة لهذه النسخة الجديدة فقط.":"La base fiscale des anciennes options n’est pas établie. J’ai revu ou corrigé les montants ci-dessous et confirme leur chiffrage hors taxes pour cette nouvelle version uniquement."}</span></label>:null}
      {quoteOptions.map((option,index)=><div key={option.key} className="grid min-w-0 gap-3 sm:grid-cols-3"><Field label={`${locale==="ar"?"الخيار":"Option"} ${index+1}`} name={`option-label-${item.id}-${option.key}`}><Input id={`option-label-${item.id}-${option.key}`} name="optionLabel" value={option.label} onChange={event=>{setQuoteOptions(rows=>rows.map(row=>row.key===option.key?{...row,label:event.target.value}:row));scheduleAutosave();}} required minLength={2} maxLength={500} dir="auto"/></Field><Field label={`${locale==="ar"?"مبلغ الخيار دون الضريبة":"Montant de l’option hors taxes"} (${item.currency})`} name={`option-price-${item.id}-${option.key}`}><Input id={`option-price-${item.id}-${option.key}`} name="optionPrice" value={option.price} onChange={event=>{setQuoteOptions(rows=>rows.map(row=>row.key===option.key?{...row,price:event.target.value}:row));scheduleAutosave();}} required inputMode="decimal" dir="ltr"/></Field><Button type="button" variant="outline" onClick={()=>{setQuoteOptions(rows=>rows.filter(row=>row.key!==option.key));scheduleAutosave();}}>{locale==="ar"?"حذف الخيار":"Retirer l’option"}</Button></div>)}
      <Button type="button" variant="outline" disabled={quoteOptions.length>=20} onClick={()=>{optionCounter.current+=1;setQuoteOptions(rows=>[...rows,{key:optionCounter.current,label:"",price:""}]);scheduleAutosave();}}>{locale==="ar"?"إضافة خيار":"Ajouter une option"}</Button>
    </fieldset>
    </WizardStep>
    <WizardStep index={3} step={wizard.step} title={wizardTitles[3]}>
    <QuoteAttachmentFields organizationId={organizationId} locale={locale} selected={quoteAttachments} onChange={value=>{setQuoteAttachments(value);scheduleAutosave();}}/>
    <Field label={m.changeReason} name={`change-${item.id}`}><Input id={`change-${item.id}`} name="changeReason" defaultValue={item.quote?.currentVersionId?"":prefill?.changeReason} required minLength={3}/></Field>
    </WizardStep>
    <WizardActions labels={wizardLabels} step={wizard.step} total={4} onGo={wizard.goTo} before={<Button type="button" variant="outline" disabled={pending} className="min-h-11" onClick={saveLocal}>{m.saveLocal}</Button>}><Button disabled={pending || draftStatus==="conflict" || !formValid || applicableRules.length===0} className="min-h-11">{pending?m.saving:m.save}</Button></WizardActions>
    {draftStatus&&draftStatus!=="conflict"?<p role={draftStatus==="failed"?"alert":"status"} aria-live="polite" className={draftStatus==="failed"?"text-sm text-destructive":"text-sm text-primary"}>{draftStatus==="saved"?m.localSaved:draftStatus==="restored"?m.localRestored:m.localFailed}</p>:null}
    {vatRegime==="EXEMPT"||vatRegime==="EXPIRED"?<p role={vatRegime==="EXPIRED"?"alert":"status"} className="text-sm">{vatRegime==="EXEMPT"?m.vatExempt:m.vatExpired} <Link href={vatStatusHref} className="underline">{m.vatStatusLink}</Link></p>:null}{effectiveOn&&applicableRules.length===0&&vatRegime!=="EXPIRED"?<p role="alert" className="text-sm text-destructive">{m.noTax}</p>:!formValid?<p role="status" className="text-sm text-muted-foreground">{m.validation}</p>:null}<Feedback state={state} m={m}/>
  </form>;
}

export function QuoteSubmitForm({ item, locale, m, identity,identityReview,organizationId }: { item:ProviderQuoteDashboard["invitations"][number];locale:"fr"|"ar";m:ProviderQuoteMessages;identity:{submit:string;correlation:string};identityReview?:ProviderQuoteIdentityReview|undefined;organizationId?:string|undefined }) {
  const [state, action, pending] = useActionState(submitQuote, idle);
  const quoteVersionId = item.quote?.currentVersionId ?? "";
  const submitKey = `matricia:provider-quote-submit:v1:${quoteVersionId}`;
  const [submitIdentity, setSubmitIdentity] = useState(identity);
  useEffect(() => {
    if (!quoteVersionId) return;
    try {
      const raw = sessionStorage.getItem(submitKey);
      if (raw) { const parsed = JSON.parse(raw) as Partial<typeof identity>; if (typeof parsed.submit === "string" && typeof parsed.correlation === "string") window.setTimeout(() => setSubmitIdentity({ submit:parsed.submit!, correlation:parsed.correlation! }), 0); }
      else sessionStorage.setItem(submitKey, JSON.stringify(identity));
    } catch { /* the server still enforces idempotence for the current request */ }
  }, [identity, quoteVersionId, submitKey]);
  useEffect(() => { if (state.status === "success") { try { sessionStorage.removeItem(submitKey); } catch { /* best effort */ } window.setTimeout(() => setSubmitIdentity(rotateSubmitIdentity()), 0); } }, [state, submitKey]);
  if (!item.quote?.currentVersionId || !["DRAFT","REVISED"].includes(item.quote.status)) return null;
  return <form action={action} className="min-w-0 space-y-2"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="quoteId" value={item.quote.id}/><input type="hidden" name="quoteVersionId" value={item.quote.currentVersionId}/><input type="hidden" name="idempotencyKey" value={submitIdentity.submit}/><input type="hidden" name="correlationId" value={submitIdentity.correlation}/><input type="hidden" name="expectedIdentityHash" value={identityReview?.identityHash??""}/>{identityReview?.verified?<><p>{locale==="ar"?"الهوية القانونية للعرض":"Identité juridique de cette offre"} : <strong>{identityReview.legalName}</strong> · <span dir="ltr">ICE {identityReview.ice??"—"}</span></p><label className="grid gap-2" htmlFor={`quote-address-${item.quote.id}`}>{locale==="ar"?"العنوان التعاقدي لمقدم الخدمات — أكد العنوان قبل النشر":"Adresse contractuelle du sous-traitant — à confirmer avant publication"}<Textarea key={identityReview.identityHash} id={`quote-address-${item.quote.id}`} name="registeredAddress" required minLength={5} maxLength={1000} defaultValue={identityReview.canonicalRegisteredAddress??""} readOnly={Boolean(identityReview.canonicalRegisteredAddress)}/>{identityReview.canonicalRegisteredAddress?<small>{locale==="ar"?"العنوان مأخوذ من الهوية القانونية المعتمدة. يمر أي تصحيح بمراجعة الهوية.":"Cette adresse provient de l’identité juridique approuvée. Toute correction passe par la revue d’identité."}</small>:null}</label><label className="flex items-start gap-3"><input key={identityReview.identityHash} type="checkbox" name="confirmed" value="yes" required/><span>{locale==="ar"?"أؤكد الهوية والعنوان القانونيين المعروضين لهذه النسخة من العرض":"Je confirme l’identité juridique affichée et l’adresse contractuelle pour cette version de l’offre"}</span></label></>:<p role="status">{m.identityRequired} <Link href={`/${locale}/sous-traitant/qualification${organizationId?`?organizationId=${encodeURIComponent(organizationId)}`:""}`}>{locale==="ar"?"مراجعة التأهيل":"Revoir la qualification"}</Link></p>}{identityReview?.verified&&identityReview.publicationAllowed===false?<p role="status">{identityReview.publicationBlockReason==="CLIENT_IDENTITY_REVIEW_REQUIRED"?(locale==="ar"?"يجب استكمال المراجعة القانونية للجهة في ملف العميل أو مراجعته الإدارية قبل نشر عرض جديد.":"La revue juridique de cette organisation doit être terminée dans son dossier Client ou sa prise en charge Admin avant de publier un nouveau devis."):(locale==="ar"?"حالة الجهة لا تسمح بنشر عروض جديدة. يلزم استكمال مراجعتها الإدارية.":"Le statut de l’organisation ne permet pas de publier de nouveaux devis. Sa revue administrative doit être finalisée.")}</p>:null}<Button disabled={pending||!identityReview?.verified||identityReview.publicationAllowed===false} className="min-h-11 w-full sm:w-fit">{pending?m.saving:m.submit}</Button><Feedback state={state} m={m}/></form>;
}

function LegacyIdentityRepublication({item,locale,m,keyValue}:{item:ProviderQuoteDashboard["invitations"][number];locale:"fr"|"ar";m:ProviderQuoteMessages;keyValue:string}){const[state,action,pending]=useActionState(reopenQuoteIdentity,idle);if(!item.quote||item.quote.status!=="SUBMITTED"||item.quote.identityAnchored)return null;return <form action={action} className="client-card space-y-3"><p>{m.identityRequired}</p><input type="hidden" name="locale" value={locale}/><input type="hidden" name="quoteId" value={item.quote.id}/><input type="hidden" name="quoteVersionId" value={item.quote.currentVersionId??""}/><input type="hidden" name="idempotencyKey" value={keyValue}/><label className="grid gap-2" htmlFor={`republish-${item.id}`}>{m.reason}<Textarea id={`republish-${item.id}`} name="reason" required minLength={10} maxLength={1000}/></label><Button disabled={pending}>{locale==="ar"?"تحديث هذا العرض ثم إعادة إرساله":"Mettre à jour ce devis puis le renvoyer"}</Button><Feedback state={state} m={m}/></form>;}

const editableStatuses = ["DRAFT", "REVISED", "REVISION_REQUESTED", "SUBMITTED"];

/** The quote form of one accepted request, or what prevents using it. The page around it shows the request, the totals and the preview. */
export function QuotePanel({ dashboard, locale, m, identities, prefills = {} }: { dashboard: ProviderQuoteDashboard; locale: "fr" | "ar"; m: ProviderQuoteMessages; identities: Record<string, { decision: string; revision: string; submit: string; correlation: string }>; prefills?: Record<string, QuotePrefill> | null }) {
  const ar = locale === "ar";
  if (dashboard.invitations.length === 0) return <p role="status">{m.empty}</p>;
  return <>{dashboard.invitations.map((item) => {
    const taxRules = taxRulesForCategory(dashboard.taxRules, item.taxCategoryCode), identity = identities[item.id]!, quote = item.quote;
    if (quote?.status === "SELECTED") return quote.selectedVersionId
      ? <SelectedQuoteIdentityReconfirmation key={item.id} quoteVersionId={quote.selectedVersionId} organizationId={dashboard.organizationId} locale={locale} />
      : <p key={item.id} role="status">{ar ? "النسخة المختارة غير متاحة. حدّثوا السياق قبل إعادة تأكيد الهوية." : "La version retenue n’est pas disponible. Actualisez la page avant de confirmer vos coordonnées."}</p>;
    if (!dashboard.canManage) return <p key={item.id} role="status">{m.readOnly}</p>;
    if (item.status !== "ACCEPTED" || (quote && !editableStatuses.includes(quote.status))) return <p key={item.id} role="status">{ar ? "لم يعد تعديل هذا العرض ممكنا." : "Ce devis ne peut plus être modifié."}</p>;
    if (quote?.currentVersionId && !prefills?.[item.id]) return <p key={item.id} role="alert">{ar ? "تعذر تحميل النسخة الحالية. أعد المحاولة قبل تعديل العرض أو نشره." : "La version actuelle n’a pas pu être chargée. Réessayez avant de modifier ou publier le devis."}</p>;
    return <Fragment key={item.id}>
      <LegacyIdentityRepublication item={item} locale={locale} m={m} keyValue={identity.revision} />
      {item.taxCategoryCode && taxRules.length > 0
        ? <QuoteForm item={item} taxRules={taxRules} exemptionRules={taxRulesForCategory(dashboard.taxRules, dashboard.vat?.exemptionCategory ?? null)} vat={dashboard.vat} organizationId={dashboard.organizationId} locale={locale} m={m} identity={identity} prefill={prefills?.[item.id]} />
        : <p role="alert" className="client-access-note">{m.taxConfigurationMissing}</p>}
    </Fragment>;
  })}</>;
}

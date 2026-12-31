"use client";
import { readableValue } from "@/modules/shared/lib/format/readable";
import { ShortReference } from "@/modules/shared/ui/short-reference";
import Link from "@/modules/shared/ui/intent-link";
import { CalendarCheck,Hourglass,MailOpen,PenLine,PieChart,ScrollText,Wallet } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import{formatDateCasablanca}from"@/modules/shared/lib/format/display";
import{formatMinor,formatBps}from"@/modules/franchise/data/governance/model";
import{useActionState,useState,useTransition}from"react";
import type{InvitationActivationPreview,InvitationActivationState}from"@/modules/franchise/data/governance/invitation-activation";
import{executeFranchiseInvitationActivation,previewFranchiseInvitation}from"./invitation-activation-actions";
export function FranchiseInvitationActivationForm({locale,keyValue,initialPreview}:{locale:"fr"|"ar";keyValue?:string;initialPreview?:InvitationActivationPreview}){const ar=locale==="ar";const[id,setId]=useState(initialPreview?.invitationId??"");const[preview,setPreview]=useState<InvitationActivationPreview|null>(initialPreview??null);const[lookupError,setLookupError]=useState(false);const[loading,start]=useTransition();const[key]=useState(()=>keyValue??crypto.randomUUID());const[state,action,pending]=useActionState(async(previous:InvitationActivationState,data:FormData)=>{try{return await executeFranchiseInvitationActivation(previous,data);}catch{return{status:"error",reason:"UNAVAILABLE"}as const;}},{status:"idle"}as InvitationActivationState);
 const messages={ORGANIZATION_STATUS:ar?"تنتظر مؤسستكم التحقق أو التفعيل. اطلبوا من المسؤول مراجعة ملف المؤسسة قبل تفعيل التفويض التعاقدي.":"Votre organisation attend sa validation ou son activation. Demandez à un responsable de vérifier son dossier avant l’activation contractuelle du mandat.",VALIDATION:ar?"تحققوا من الحقول والتأكيد الصريح.":"Vérifiez les champs et la confirmation explicite.",PROOF_REQUIRED:ar?"يلزم إثبات موثّق لتوقيع هذا التفويض ونسخته وأطرافه. لم يتم تفعيل أي عقد.":"Une preuve vérifiée de signature de ce mandat, de sa version et de ses parties est requise. Aucun contrat n’a été activé.",ENVIRONMENT:ar?"المحاكاة غير متاحة في هذا الموقع.":"L’essai n’est pas disponible sur ce site.",MFA:ar?"أكّدوا رمز الأمان، ثم أعيدوا المحاولة.":"Confirmez votre code de sécurité, puis recommencez.",CHANGED:ar?"تغير التفويض أو انتهت الدعوة. أعيدوا تحميل التفاصيل قبل المحاولة.":"Le mandat a changé ou l’invitation a expiré. Rechargez ses détails avant de réessayer.",FORBIDDEN:ar?"الدعوة تخص مستلماً أو منظمة أخرى، أو أن صلاحية الوصول انتهت.":"L’invitation appartient à un autre destinataire ou à une autre organisation, ou votre autorisation a expiré.",UNAVAILABLE:ar?"تعذر إتمام العملية. تم الاحتفاظ بالبيانات المدخلة.":"L’opération n’a pas abouti. Votre saisie est conservée."};
 const environments={DEVELOPMENT:ar?"تطوير":"Développement",STAGING:ar?"اختبار ما قبل الإنتاج":"Préproduction",PRODUCTION:ar?"إنتاج":"Production",UNCONFIGURED:ar?"غير مهيأ":"Non configuré"};
 const modes={EXEMPT:ar?"إعفاء":"Exonération",UPFRONT:ar?"دفعة واحدة":"Comptant",INSTALLMENT:ar?"أقساط":"Échelonnement",REVENUE_WITHHOLDING:ar?"اقتطاع من الإيرادات":"Retenue sur recettes"};
 const closed=pending||state.status==="success"||preview?.status!=="SENT";
 return (
  <>
   {initialPreview ? null : (
    <section className="client-card" aria-labelledby="invitation-lookup">
     <WorkspaceHeading id="invitation-lookup" Icon={MailOpen} title={ar?"دعوة لتولي امتياز":"Invitation à un mandat"} detail={ar?"الصقوا مرجع الدعوة المستلمة لقراءة التفويض المقترح.":"Collez la référence reçue pour lire le mandat proposé."}/>
     <div className="ws-form">
      <WorkspaceField id="invitation-id" label={ar?"مرجع الدعوة":"Référence de l’invitation"}><input id="invitation-id" value={id} onChange={event=>{setId(event.target.value);setPreview(null);}} dir="ltr"/></WorkspaceField>
      <div className="ws-form__foot"><button type="button" disabled={loading||pending} className="client-cta" onClick={()=>start(async()=>{try{const result=await previewFranchiseInvitation(id);setPreview(result);setLookupError(!result);}catch{setLookupError(true);}})}>{loading?(ar?"جارٍ التحميل…":"Chargement…"):(ar?"قراءة التفويض":"Lire le mandat")}</button></div>
      {lookupError?<p role="alert">{ar?"الدعوة غير متاحة. تحققوا من حساب المستلم والمنظمة.":"L’invitation est indisponible. Vérifiez le compte du destinataire et son organisation."}</p>:null}
     </div>
    </section>
   )}
   {preview ? (
    <>
     <WorkspaceFigures title={ar?"التفويض باختصار":"Le mandat en bref"} items={[
      {id:"fee",label:ar?"رسم الانضمام":"Droit d’entrée",value:<bdi>{preview.entryFeeMinor===null?"—":formatMinor(preview.entryFeeMinor,"MAD",locale)}</bdi>,note:preview.entryFeeMode?`${modes[preview.entryFeeMode]}${preview.entryFeeTermMonths?` · ${preview.entryFeeTermMonths} ${ar?"أشهر":"mois"}`:""}`:undefined,tone:"peach",Icon:Wallet},
      {id:"share",label:ar?"حصتكم":"Votre part",value:<bdi>{preview.franchiseeShareBps===null?"—":formatBps(preview.franchiseeShareBps)}</bdi>,tone:"mint",Icon:PieChart},
      {id:"from",label:ar?"بداية التفويض":"Début du mandat",value:preview.effectiveFrom?formatDateCasablanca(preview.effectiveFrom,locale):"—",note:preview.effectiveUntil?`${ar?"إلى":"Jusqu’au"} ${formatDateCasablanca(preview.effectiveUntil,locale)}`:(ar?"دون تاريخ نهاية":"Sans date de fin"),tone:"violet",Icon:CalendarCheck},
      {id:"expires",label:ar?"الرد قبل":"Répondre avant le",value:formatDateCasablanca(preview.expiresAt,locale),tone:"coral",Icon:Hourglass},
     ]}/>
     <section className="client-card" aria-labelledby="mandate-terms">
      <WorkspaceHeading id="mandate-terms" Icon={ScrollText} title={ar?"ما يقترحه التفويض":"Ce que propose le mandat"} detail={preview.mandateVersion?`${ar?"النسخة":"Version"} ${preview.mandateVersion}`:(ar?"بانتظار الموافقة المركزية":"En attente d’approbation par Matricia")}/>
      <details className="ws-more"><summary>{ar?"الحقوق والالتزامات والشروط":"Droits, obligations et conditions"}</summary><pre className="font-sans max-h-96 overflow-auto whitespace-pre-wrap break-words">{readableValue({rights:preview.rights,obligations:preview.obligations,contract:preview.contract},locale)}</pre></details>
      <details className="ws-more"><summary>{ar?"تفاصيل تقنية":"Détails techniques"}</summary><dl className="ws-lines"><div><dt>{ar?"بصمة النسخة":"Empreinte de la version"}</dt><dd dir="ltr" className="break-all font-mono">{preview.mandateHash??"—"}</dd></div><div><dt>{ar?"البيئة":"Environnement"}</dt><dd>{environments[preview.environment]}</dd></div></dl></details>
     </section>
     <section className="client-card" aria-labelledby="mandate-accept">
      <WorkspaceHeading id="mandate-accept" Icon={PenLine} tone="mint" title={ar?"قبول التفويض":"Accepter le mandat"} detail={preview.verifiedLegalProof?(ar?"تم التحقق من توقيعكم. أدخلوا الرمز المستلم للقبول.":"Votre signature est vérifiée. Entrez le code reçu pour accepter."):(ar?"لا يبدأ التفويض إلا بعد التحقق من توقيع الطرفين. لا يوجد توقيع متحقق منه بعد.":"Le mandat ne commence qu’après la signature vérifiée des deux parties. Aucune signature vérifiée pour l’instant.")}/>
      <form action={action}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="invitationId" value={preview.invitationId}/><input type="hidden" name="rowVersion" value={preview.rowVersion}/><input type="hidden" name="mandateVersionId" value={preview.mandateVersionId??""}/><input type="hidden" name="mandateHash" value={preview.mandateHash??""}/><input type="hidden" name="idempotencyKey" value={key}/>
       <fieldset disabled={closed} className="ws-form">
        <WorkspaceField id="invitation-token" label={ar?"الرمز الخاص المستلم مع الدعوة":"Code privé reçu avec l’invitation"}><input id="invitation-token" type="password" name="invitationToken" autoComplete="one-time-code" minLength={24} maxLength={1000} required/></WorkspaceField>
        <div className="ws-form__foot"><button type="submit" name="mode" value="CONTRACTUAL" disabled={!preview.verifiedLegalProof} className="client-cta">{ar?"قبول التفويض الموقّع":"Accepter le mandat signé"}</button></div>
        {preview.demoAvailable?<div className="ws-form__wide ws-panel"><h3>{ar?"محاكاة دون عقد":"Essai, sans contrat"}</h3><label className="ws-check"><input type="checkbox" name="demoConfirmed" value="yes"/><span>{ar?"أفهم أن هذه محاكاة فقط: لا عقد ولا توقيع قانوني.":"Je comprends que c’est un essai : ni contrat, ni signature juridique."}</span></label><div className="ws-actions"><button type="submit" name="mode" value="NON_CONTRACTUAL_DEMO" className="client-ghost-link">{ar?"محاكاة القبول":"Essayer l’acceptation"}</button></div></div>:null}
       </fieldset>
      </form>
      <p role={state.status==="error"?"alert":"status"}>{pending?(ar?"جارٍ التنفيذ…":"Traitement…"):state.status==="error"?messages[state.reason]:state.status==="success"?(state.mode==="NON_CONTRACTUAL_DEMO"?(ar?"تم تسجيل المحاكاة. لم يتم توقيع أو تفعيل أي عقد.":"Essai enregistré. Aucun contrat n’a été signé ni activé."):(ar?"تم تفعيل التفويض استناداً إلى توقيع متحقق منه.":"Le mandat est actif : votre signature a été vérifiée.")):null}</p>
      {state.status==="success"?<p>{ar?"الإثبات":"Preuve"} <bdi dir="ltr" className="font-mono"><ShortReference value={state.evidenceHash}/></bdi></p>:null}
      <div className="ws-actions">
       {state.status==="error"&&state.reason==="ORGANIZATION_STATUS"?<Link className="client-ghost-link" href={`/${locale}/organisation?organizationId=${preview.organizationId}`}>{ar?"فتح ملف المؤسسة":"Ouvrir le dossier de l’entreprise"}</Link>:null}
       {state.status==="error"&&state.reason==="MFA"?<Link className="client-ghost-link" href={`/${locale}/securite/compte`}>{ar?"تأكيد رمز الأمان":"Confirmer mon code de sécurité"}</Link>:null}
       {state.status==="success"?<Link className="client-cta" href={`/${locale}/franchise/gouvernance?organizationId=${preview.organizationId}&franchiseId=${state.franchiseId}`}>{ar?"فتح التفويض":"Ouvrir le mandat"}</Link>:null}
      </div>
     </section>
    </>
   ) : null}
  </>
 );
}

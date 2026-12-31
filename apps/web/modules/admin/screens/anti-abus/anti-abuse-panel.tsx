"use client";
import { useActionState,useId } from "react";
import { AlertTriangle,ListChecks,PencilLine,ShieldCheck,SlidersHorizontal } from "lucide-react";
import { auditWords } from "@/modules/admin/data/audit/words";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { StableIdempotencyField } from "@/modules/shared/ui/stable-idempotency-field";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { createRule,decideCase,type State } from "./actions";

type Rule = { id: string; rule_code: string; version: number; event_type: string; window_seconds: number; max_events: number; review_score: number; block_score: number; status: string };
type Case = { id: string; subject_type: string; subject_hash: string; risk_score: number; event_count: number; recommended_action: string; status: string; row_version: number; opened_at: string };
const idle: State = { status: "idle" };

const copy = {
  fr: {
    figures: "Chiffres clés des abus", open: "Cas à examiner", nothing: "Rien à examiner", high: "Risque élevé", highNote: "80 sur 100 ou plus", active: "Règles actives", drafts: "Brouillons",
    queue: "Cas à examiner", queueLead: "Le risque le plus élevé d’abord. Rien n’est bloqué sans votre décision.",
    empty: "Aucun cas à examiner", emptyLead: "Un cas s’ouvre ici quand une règle active est dépassée. Une personne décide ensuite.",
    risk: "Risque", events: "Événements comptés", advice: "Conseil de la règle", opened: "Ouvert le",
    reason: "Motif", reasonHint: "10 caractères au moins. La décision et son motif restent dans le journal d’audit.", approve: "Activité normale", dismiss: "Écarter le cas", block: "Bloquer",
    rules: "Règles", rulesLead: "Ce que chaque règle compte, et à partir de quand elle alerte.", noRules: "Aucune règle", noRulesLead: "Sans règle active, aucun cas ne s’ouvre.",
    version: "Version", limit: "Limite", reach: (count: number, span: string) => `${count} en ${span}`, review: "Examen à partir de", blockFrom: "Blocage conseillé à partir de", status: "État",
    add: "Ajouter ou remplacer une règle", addLead: "Une nouvelle version remplace l’ancienne pour le même code.", code: "Code de la règle", codeHint: "Majuscules et tirets bas. Exemple : LOGIN_BURST",
    event: "Événement compté", eventHint: "Choisissez dans la liste ou écrivez le code exact.", window: "Durée observée (en secondes)", windowHint: "3600 secondes font une heure.", max: "Nombre d’événements permis",
    reviewScore: "Risque qui demande un examen (1 à 100)", blockScore: "Risque qui conseille un blocage (1 à 100)", more: "Conditions techniques (JSON)", activate: "Appliquer tout de suite", save: "Enregistrer la règle",
    readOnly: "Lecture seule : votre rôle permet de consulter, pas de décider.", success: "Enregistré.", error: "L’opération n’a pas abouti. Vérifiez les champs et réessayez.",
  },
  ar: {
    figures: "الأرقام الأساسية لإساءة الاستخدام", open: "حالات للفحص", nothing: "لا شيء للفحص", high: "خطر مرتفع", highNote: "80 من 100 أو أكثر", active: "قواعد نشطة", drafts: "مسودات",
    queue: "حالات للفحص", queueLead: "الأخطر أولاً. لا يُحظر أي شيء دون قراركم.",
    empty: "لا توجد حالة للفحص", emptyLead: "تُفتح حالة هنا عند تجاوز قاعدة نشطة، ثم يقرر شخص.",
    risk: "الخطر", events: "الأحداث المحسوبة", advice: "توصية القاعدة", opened: "فُتحت في",
    reason: "السبب", reasonHint: "10 أحرف على الأقل. يبقى القرار وسببه في سجل التدقيق.", approve: "نشاط عادي", dismiss: "استبعاد الحالة", block: "حظر",
    rules: "القواعد", rulesLead: "ما تحسبه كل قاعدة ومتى تنبّه.", noRules: "لا توجد قاعدة", noRulesLead: "دون قاعدة نشطة لا تُفتح أي حالة.",
    version: "الإصدار", limit: "الحد", reach: (count: number, span: string) => `${count} خلال ${span}`, review: "فحص ابتداءً من", blockFrom: "حظر موصى به ابتداءً من", status: "الحالة",
    add: "إضافة قاعدة أو استبدالها", addLead: "يحل الإصدار الجديد محل القديم لنفس الرمز.", code: "رمز القاعدة", codeHint: "أحرف لاتينية كبيرة وشرطات سفلية. مثال: LOGIN_BURST",
    event: "الحدث المحسوب", eventHint: "اختاروا من القائمة أو اكتبوا الرمز بدقة.", window: "المدة المرصودة (بالثواني)", windowHint: "3600 ثانية تساوي ساعة.", max: "عدد الأحداث المسموح",
    reviewScore: "خطر يستوجب الفحص (من 1 إلى 100)", blockScore: "خطر يوصي بالحظر (من 1 إلى 100)", more: "شروط تقنية (JSON)", activate: "تطبيق فوري", save: "حفظ القاعدة",
    readOnly: "قراءة فقط: دوركم يسمح بالاطلاع لا بالقرار.", success: "تم الحفظ.", error: "لم تكتمل العملية. تحققوا من الحقول وأعيدوا المحاولة.",
  },
} as const;
type Copy = (typeof copy)[keyof typeof copy];

const EVENTS = [["AUTH.LOGIN_FAILURE", "Connexion refusée", "دخول مرفوض"], ["NETWORK.INVITATION_CREATE", "Invitation envoyée", "دعوة مرسلة"], ["RFQ.QUOTE_SUBMIT", "Devis envoyé", "عرض سعر مرسل"], ["KYC.DOCUMENT_UPLOAD", "Document déposé", "وثيقة مرفوعة"]] as const;
const RULES: Readonly<Record<string, readonly [string, string]>> = { LOGIN_BURST: ["Connexions répétées", "محاولات دخول متكررة"], INVITE_FLOOD: ["Envoi massif d’invitations", "إرسال مكثف للدعوات"], QUOTE_SPAM: ["Devis en série", "عروض أسعار متتالية"], DOC_TAMPER: ["Document modifié", "وثيقة معدلة"] };
const SUBJECTS: Readonly<Record<string, readonly [string, string]>> = { ACCOUNT: ["Un compte", "حساب"], USER: ["Un compte", "حساب"], ORGANIZATION: ["Une entreprise", "مؤسسة"], IP: ["Une adresse internet", "عنوان إنترنت"] };

function words(code: string, known: Readonly<Record<string, readonly [string, string]>>, locale: "fr" | "ar") {
  const name = known[code];
  if (name) return name[locale === "ar" ? 1 : 0];
  const status = localizeStatus(code, locale);
  return status === code ? auditWords(code, locale) : status;
}
const eventWords = (code: string, locale: "fr" | "ar") => EVENTS.find(([value]) => value === code)?.[locale === "ar" ? 2 : 1] ?? auditWords(code, locale);
function span(seconds: number, locale: "fr" | "ar") {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes % 60 === 0 ? `${minutes / 60} ${locale === "ar" ? "س" : "h"}` : `${minutes} ${locale === "ar" ? "د" : "min"}`;
}

export function AntiAbusePanel({ locale, rules, cases, canMutate }: { locale: "fr" | "ar"; rules: Rule[]; cases: Case[]; canMutate: boolean }) {
  const c = copy[locale];
  const active = rules.filter((rule) => rule.status === "ACTIVE").length, drafts = rules.filter((rule) => rule.status === "DRAFT").length, high = cases.filter((item) => item.risk_score >= 80).length;
  return (
    <>
      <WorkspaceFigures title={c.figures} items={[
        { id: "open", label: c.open, value: cases.length, note: cases.length ? undefined : c.nothing, tone: "coral", Icon: AlertTriangle },
        { id: "high", label: c.high, value: high, note: c.highNote, tone: "peach", Icon: AlertTriangle },
        { id: "active", label: c.active, value: active, tone: "mint", Icon: ShieldCheck },
        { id: "drafts", label: c.drafts, value: drafts, tone: "violet", Icon: PencilLine },
      ]} />
      {canMutate ? null : <p className="client-card" role="note">{c.readOnly}</p>}
      {cases.length ? (
        <section className="client-card" aria-labelledby="abuse-cases">
          <WorkspaceHeading id="abuse-cases" Icon={ListChecks} tone="coral" title={c.queue} detail={c.queueLead} />
          <PagedList className="ws-cards" locale={locale} label={c.queue} pageSize={9} items={cases.map((item) => <CaseCard key={item.id} locale={locale} item={item} c={c} canMutate={canMutate} />)} />
        </section>
      ) : <WorkspaceEmpty Icon={ShieldCheck} title={c.empty} detail={c.emptyLead} />}
      {rules.length ? (
        <section className="client-card" aria-labelledby="abuse-rules">
          <WorkspaceHeading id="abuse-rules" Icon={SlidersHorizontal} title={c.rules} detail={c.rulesLead} />
          <PagedList className="ws-cards" locale={locale} label={c.rules} pageSize={9} items={rules.map((rule) => (
            <li key={rule.id}>
              <div className="ws-cards__head"><h3 title={rule.rule_code}>{words(rule.rule_code, RULES, locale)}</h3><span className="client-status-chip" data-tone={rule.status === "ACTIVE" ? "mint" : "peach"}>{localizeStatus(rule.status, locale)}</span></div>
              <dl className="ws-lines">
                <div><dt>{c.event}</dt><dd title={rule.event_type}>{eventWords(rule.event_type, locale)}</dd></div>
                <div><dt>{c.limit}</dt><dd>{c.reach(rule.max_events, span(rule.window_seconds, locale))}</dd></div>
                <div><dt>{c.review}</dt><dd><bdi dir="ltr">{rule.review_score}/100</bdi></dd></div>
                <div><dt>{c.blockFrom}</dt><dd><bdi dir="ltr">{rule.block_score}/100</bdi></dd></div>
                <div><dt>{c.version}</dt><dd>{rule.version}</dd></div>
              </dl>
            </li>
          ))} />
        </section>
      ) : <WorkspaceEmpty Icon={SlidersHorizontal} title={c.noRules} detail={c.noRulesLead} />}
      {canMutate ? <WorkspaceDisclosure Icon={PencilLine} title={c.add} detail={c.addLead}><RuleForm locale={locale} c={c} /></WorkspaceDisclosure> : null}
    </>
  );
}

function RuleForm({ locale, c }: { locale: "fr" | "ar"; c: Copy }) {
  const [state, action, pending] = useActionState(createRule, idle), id = useId();
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <StableIdempotencyField name="key" />
      <WorkspaceField id={`${id}-code`} label={c.code} hint={c.codeHint}><input id={`${id}-code`} aria-describedby={`${id}-code-hint`} name="ruleCode" dir="ltr" pattern="[A-Z][A-Z0-9_]+" minLength={3} maxLength={80} required /></WorkspaceField>
      <WorkspaceField id={`${id}-event`} label={c.event} hint={c.eventHint}>
        <input id={`${id}-event`} aria-describedby={`${id}-event-hint`} name="eventType" dir="ltr" list={`${id}-events`} pattern="[A-Z][A-Z0-9_.\-]+" minLength={3} maxLength={100} required />
        <datalist id={`${id}-events`}>{EVENTS.map(([code, fr, ar]) => <option key={code} value={code}>{locale === "ar" ? ar : fr}</option>)}</datalist>
      </WorkspaceField>
      <WorkspaceField id={`${id}-window`} label={c.window} hint={c.windowHint}><input id={`${id}-window`} aria-describedby={`${id}-window-hint`} name="windowSeconds" type="number" min={60} max={2592000} defaultValue={3600} required /></WorkspaceField>
      <WorkspaceField id={`${id}-max`} label={c.max}><input id={`${id}-max`} name="maxEvents" type="number" min={1} max={100000} defaultValue={10} required /></WorkspaceField>
      <WorkspaceField id={`${id}-review`} label={c.reviewScore}><input id={`${id}-review`} name="reviewScore" type="number" min={1} max={100} defaultValue={50} required /></WorkspaceField>
      <WorkspaceField id={`${id}-block`} label={c.blockScore}><input id={`${id}-block`} name="blockScore" type="number" min={1} max={100} defaultValue={80} required /></WorkspaceField>
      <details className="ws-more ws-form__wide"><summary>{c.more}</summary><WorkspaceField id={`${id}-conditions`} label={c.more}><textarea id={`${id}-conditions`} name="conditions" dir="ltr" defaultValue="{}" maxLength={8000} /></WorkspaceField></details>
      <label className="ws-check ws-form__wide"><input type="checkbox" name="activate" value="yes" />{c.activate}</label>
      <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{c.save}</button><Feedback state={state} c={c} /></div>
    </form>
  );
}

function CaseCard({ locale, item, c, canMutate }: { locale: "fr" | "ar"; item: Case; c: Copy; canMutate: boolean }) {
  const [state, action, pending] = useActionState(decideCase, idle), id = useId();
  return (
    <li>
      <div className="ws-cards__head"><h3>{words(item.subject_type, SUBJECTS, locale)}</h3><span className="client-status-chip" data-tone={item.risk_score >= 80 ? "coral" : "peach"}>{c.risk} <bdi dir="ltr">{item.risk_score}/100</bdi></span></div>
      <dl className="ws-lines">
        <div><dt>{c.events}</dt><dd>{item.event_count}</dd></div>
        <div><dt>{c.advice}</dt><dd>{localizeStatus(item.recommended_action, locale)}</dd></div>
        <div><dt>{c.opened}</dt><dd>{formatDateTimeCasablanca(item.opened_at, locale)}</dd></div>
      </dl>
      {canMutate ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="caseId" value={item.id} />
          <input type="hidden" name="rowVersion" value={item.row_version} />
          <StableIdempotencyField name="key" />
          <WorkspaceField id={`${id}-reason`} label={c.reason} hint={c.reasonHint} wide><textarea id={`${id}-reason`} aria-describedby={`${id}-reason-hint`} name="reason" minLength={10} maxLength={2000} required /></WorkspaceField>
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta" name="decision" value="BLOCKED" disabled={pending}>{c.block}</button>
            <button type="submit" className="admin-soft-cta" name="decision" value="APPROVED" disabled={pending}>{c.approve}</button>
            <button type="submit" className="admin-soft-cta" name="decision" value="DISMISSED" disabled={pending}>{c.dismiss}</button>
          </div>
          <Feedback state={state} c={c} />
        </form>
      ) : null}
    </li>
  );
}

function Feedback({ state, c }: { state: State; c: Copy }) {
  return state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? c.error : c.success}</p>;
}

import type { ReactNode } from "react";
import { BellRing,CheckCircle2,Hourglass,ShieldCheck } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { minutesInWords } from "@/modules/shared/lib/format/duration";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { franchiseStageLabel } from "@/modules/franchise/data/spaces/labels";

export type FollowupRule = {
  id: string; status: "PENDING_APPROVAL" | "ACTIVE"; version: number; place: string; reason: string;
  stages: readonly string[]; reminders: readonly number[]; retries: readonly number[];
  attempts: number; weekly: number; from: string; until: string | null;
};

const copy = {
  fr: {
    figures: "Chiffres clés des relances", waiting: "Règles à approuver", active: "Règles en vigueur", limit: "Relances par semaine, au plus", nothing: "Rien à décider",
    waitingTitle: "À approuver", waitingLead: "Lisez les délais et les limites, puis décidez. Une règle proposée ne relance personne avant votre accord.",
    activeTitle: "Règles en vigueur", activeLead: "Ce que chaque franchise applique aujourd’hui à ses invitations restées sans réponse.",
    none: "Aucune règle à approuver", noneLead: "Quand un franchisé propose un nouveau rythme de relance, il apparaît ici avec ses délais et le bouton de décision.",
    noActive: "Aucune règle en vigueur", noActiveLead: "Aucune relance ne part tant qu’un franchisé n’a pas proposé une règle et qu’elle n’a pas été approuvée ici.",
    safe: "Une relance est un rappel. Elle ne change ni l’avancement d’une invitation, ni les droits financiers, ni les accès.",
    version: "Règle", who: "Concerne", when: "Rappels envoyés après", retry: "Si l’envoi échoue, nouvel essai après", attempts: "Essais au plus", weekly: "Rappels par semaine, au plus", from: "En vigueur depuis", starts: "S’applique dès", until: "Jusqu’au",
  },
  ar: {
    figures: "الأرقام الأساسية للتذكيرات", waiting: "قواعد تنتظر الاعتماد", active: "قواعد سارية", limit: "أقصى عدد للتذكيرات أسبوعياً", nothing: "لا قرار مطلوب",
    waitingTitle: "في انتظار الاعتماد", waitingLead: "اقرؤوا الآجال والحدود ثم قرروا. لا ترسل القاعدة المقترحة أي تذكير قبل موافقتكم.",
    activeTitle: "القواعد السارية", activeLead: "ما يطبقه كل امتياز اليوم على الدعوات التي بقيت دون جواب.",
    none: "لا توجد قاعدة تنتظر الاعتماد", noneLead: "عندما يقترح صاحب امتياز وتيرة جديدة، تظهر هنا بآجالها مع زر القرار.",
    noActive: "لا توجد قاعدة سارية", noActiveLead: "لا يُرسل أي تذكير ما دام صاحب الامتياز لم يقترح قاعدة ولم تُعتمد هنا.",
    safe: "التذكير مجرد تنبيه: لا يغير تقدم الدعوة ولا الحقوق المالية ولا صلاحيات الدخول.",
    version: "القاعدة", who: "تخص", when: "تُرسل التذكيرات بعد", retry: "إذا فشل الإرسال، محاولة جديدة بعد", attempts: "أقصى عدد للمحاولات", weekly: "أقصى عدد للتذكيرات أسبوعياً", from: "سارية منذ", starts: "تُطبق ابتداءً من", until: "إلى غاية",
  },
} as const;

export function FollowupRulesBoard({ locale, rules, decision }: { locale: Locale; rules: readonly FollowupRule[]; decision: (rule: FollowupRule) => ReactNode }) {
  const c = copy[locale], list = (minutes: readonly number[]) => minutes.map((value) => minutesInWords(value, locale)).join(locale === "ar" ? "، ثم " : ", puis ") || "—";
  const waiting = rules.filter((rule) => rule.status === "PENDING_APPROVAL"), active = rules.filter((rule) => rule.status === "ACTIVE");
  const weekly = active.length ? Math.max(...active.map((rule) => rule.weekly)) : null;
  const card = (rule: FollowupRule) => (
    <li key={rule.id}>
      <div className="ws-cards__head"><h3>{rule.place}</h3><span className="client-status-chip" data-tone={rule.status === "ACTIVE" ? "mint" : "peach"}>{c.version} {rule.version}</span></div>
      <p>{rule.reason}</p>
      <dl className="ws-lines">
        <div><dt>{c.who}</dt><dd>{rule.stages.map((stage) => franchiseStageLabel(stage, locale)).join(" · ")}</dd></div>
        <div><dt>{c.when}</dt><dd>{list(rule.reminders)}</dd></div>
        <div><dt>{c.retry}</dt><dd>{list(rule.retries)}</dd></div>
        <div><dt>{c.attempts}</dt><dd>{rule.attempts}</dd></div>
        <div><dt>{c.weekly}</dt><dd>{rule.weekly}</dd></div>
        <div><dt>{rule.status === "ACTIVE" ? c.from : c.starts}</dt><dd>{formatDateTimeCasablanca(rule.from, locale)}</dd></div>
        {rule.until ? <div><dt>{c.until}</dt><dd>{formatDateTimeCasablanca(rule.until, locale)}</dd></div> : null}
      </dl>
      {rule.status === "PENDING_APPROVAL" ? decision(rule) : null}
    </li>
  );
  return (
    <>
      <WorkspaceFigures title={c.figures} items={[
        { id: "waiting", label: c.waiting, value: waiting.length, note: waiting.length ? undefined : c.nothing, tone: "peach", Icon: Hourglass },
        { id: "active", label: c.active, value: active.length, tone: "mint", Icon: CheckCircle2 },
        ...(weekly === null ? [] : [{ id: "limit", label: c.limit, value: weekly, tone: "violet" as const, Icon: BellRing }]),
      ]} />
      {waiting.length ? (
        <section className="client-card" aria-labelledby="followup-waiting">
          <WorkspaceHeading id="followup-waiting" Icon={Hourglass} tone="peach" title={c.waitingTitle} detail={c.waitingLead} />
          <ul className="ws-cards">{waiting.map(card)}</ul>
        </section>
      ) : <WorkspaceEmpty Icon={CheckCircle2} title={c.none} detail={c.noneLead} />}
      {active.length ? (
        <section className="client-card" aria-labelledby="followup-active">
          <WorkspaceHeading id="followup-active" Icon={BellRing} tone="mint" title={c.activeTitle} detail={c.activeLead} />
          <ul className="ws-cards">{active.map(card)}</ul>
        </section>
      ) : <WorkspaceEmpty Icon={BellRing} title={c.noActive} detail={c.noActiveLead} />}
      <p className="client-access-note"><ShieldCheck aria-hidden className="inline size-4" /> {c.safe}</p>
    </>
  );
}

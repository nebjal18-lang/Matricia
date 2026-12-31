"use client";

import { useActionState,useState } from "react";
import { Gift,PencilLine } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { businessReference } from "@/modules/shared/lib/format/business-reference";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { createRule } from "./actions";
import { CommandFields,Feedback,idle,NamedVersion,Period,Reason,text,words,type Row } from "./shared";

/** The only event Matricia records today for a reward; a rule waiting for another one never pays anybody. */
const RECORDED_EVENT = "REFERRAL_VERIFIED";

function audienceLabel(code: string, locale: Locale): string {
  const t = words(locale);
  if (code === "CLIENT_ORGANIZATION") return t("Client qui parraine", "العميل الذي يدعو");
  if (code === "REFERRED_CLIENT") return t("Client parrainé", "العميل المدعو");
  if (code === "REFERRED_PROVIDER") return t("Sous-traitant parrainé", "المقاول من الباطن المدعو");
  return t("Autre bénéficiaire", "مستفيد آخر");
}

export function RulesSection({ locale, rules, idempotencyKey }: { locale: Locale; rules: readonly Row[]; idempotencyKey: string }) {
  const t = words(locale), [state, action, pending] = useActionState(createRule, idle), [choice, setChoice] = useState("");
  const latest = [...new Map([...rules].sort((a, b) => Number(a.version_number) - Number(b.version_number)).map((rule) => [text(rule.rule_code), rule])).values()];
  const source = latest.find((rule) => text(rule.rule_code) === choice);
  const number = (name: string, column: string, fallback: string, label: string, hint?: string, min = 1) => (
    <WorkspaceField id={`rule-${name}`} label={label} hint={hint}>
      <input key={choice} id={`rule-${name}`} name={name} type="number" inputMode="numeric" min={min} step={1} required defaultValue={source ? text(source[column]) : fallback} aria-describedby={hint ? `rule-${name}-hint` : undefined} />
    </WorkspaceField>
  );
  const card = (rule: Row) => (
    <li key={text(rule.id)}>
      <div className="ws-cards__head">
        <h3>{audienceLabel(text(rule.audience_type), locale)}</h3>
        <span className="client-status-chip" data-tone={rule.status === "ACTIVE" ? "mint" : rule.status === "DRAFT" ? "sky" : "peach"}>{localizeStatus(text(rule.status), locale)}</span>
      </div>
      <p className="ws-cards__price">{text(rule.bonus_credits)} <small>{t("crédits offerts", "رصيد مهدى")}</small></p>
      <p>{text(rule.change_reason)}</p>
      <dl className="ws-lines">
        <div><dt>{t("Quand", "متى")}</dt><dd>{rule.trigger_event === RECORDED_EVENT ? t("Parrainage vérifié", "بعد التحقق من الدعوة") : t("Événement jamais enregistré : cette règle ne donne rien", "حدث لا يُسجل: هذه القاعدة لا تمنح شيئاً")}</dd></div>
        <div><dt>{t("Au plus par entreprise", "الحد الأقصى لكل مؤسسة")}</dt><dd>{text(rule.per_recipient_cap_credits)}</dd></div>
        <div><dt>{t("Au plus en tout", "الحد الأقصى الإجمالي")}</dt><dd>{text(rule.global_cap_credits)}</dd></div>
        <div><dt>{t("Crédits valables", "صلاحية الأرصدة")}</dt><dd>{t(`${text(rule.credit_validity_days)} jours`, `${text(rule.credit_validity_days)} يوماً`)}</dd></div>
        <div><dt>{t("Accord d’une personne", "موافقة شخص")}</dt><dd>{rule.requires_approval ? t("Obligatoire", "إلزامية") : t("Non demandé", "غير مطلوبة")}</dd></div>
        <div><dt>{t("Commence le", "تبدأ في")}</dt><dd>{formatDateTimeCasablanca(text(rule.effective_from), locale)}</dd></div>
        <div><dt>{t("Référence", "المرجع")}</dt><dd><bdi>{businessReference(text(rule.rule_code))} · v{text(rule.version_number)}</bdi></dd></div>
      </dl>
    </li>
  );
  return (
    <>
      {rules.length ? (
        <section className="client-card" aria-labelledby="incentive-rules">
          <WorkspaceHeading id="incentive-rules" Icon={Gift} tone="peach" title={t("Crédits offerts pour un parrainage", "أرصدة مهداة مقابل الدعوة")} detail={t("Qui reçoit combien, et dans quelles limites.", "من يحصل على ماذا، وضمن أي حدود.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Règles de parrainage", "قواعد الدعوات")} items={rules.map(card)} />
        </section>
      ) : <WorkspaceEmpty Icon={Gift} title={t("Aucun crédit offert pour un parrainage", "لا توجد أرصدة مهداة مقابل الدعوة")} detail={t("Créez une première règle ci-dessous : elle dira qui reçoit des crédits, combien et jusqu’à quelle limite.", "أنشئوا أول قاعدة أدناه: تحدد من يحصل على الأرصدة وكم وإلى أي حد.")} />}
      <WorkspaceDisclosure id="nouvelle-regle" Icon={PencilLine} title={t("Créer ou modifier une règle de parrainage", "إنشاء أو تعديل قاعدة دعوة")} detail={t("Une règle ne se modifie pas : la nouvelle version remplace l’ancienne à la date choisie.", "لا تُعدل القاعدة: تحل النسخة الجديدة محل القديمة في التاريخ المختار.")}>
        <form action={action} className="ws-form">
          <CommandFields locale={locale} idempotencyKey={idempotencyKey} />
          <input type="hidden" name="trigger" value={RECORDED_EVENT} /><input type="hidden" name="eligibility" value="{}" />
          <NamedVersion locale={locale} id="rule" choice={choice} onChoice={setChoice} createLabel={t("Créer une nouvelle règle", "إنشاء قاعدة جديدة")} existing={latest.map((rule) => ({ code: text(rule.rule_code), label: `${audienceLabel(text(rule.audience_type), locale)} · ${businessReference(text(rule.rule_code))}` }))} />
          <WorkspaceField id="rule-audience" label={t("Qui reçoit les crédits ?", "من يحصل على الأرصدة؟")}>
            <select key={choice} id="rule-audience" name="audience" required defaultValue={source ? text(source.audience_type) : "CLIENT_ORGANIZATION"}>
              {["CLIENT_ORGANIZATION", "REFERRED_CLIENT"].map((value) => <option key={value} value={value}>{audienceLabel(value, locale)}</option>)}
            </select>
          </WorkspaceField>
          <WorkspaceField id="rule-status" label={t("État", "الحالة")}>
            <select key={choice} id="rule-status" name="status" required defaultValue={source ? text(source.status) : "DRAFT"}>
              {["DRAFT", "ACTIVE", "PAUSED", "RETIRED"].map((value) => <option key={value} value={value}>{localizeStatus(value, locale)}</option>)}
            </select>
          </WorkspaceField>
          {number("bonus", "bonus_credits", "100", t("Crédits offerts", "الأرصدة المهداة"))}
          {number("recipientCap", "per_recipient_cap_credits", "500", t("Au plus par entreprise", "الحد الأقصى لكل مؤسسة"), t("Au moins le nombre de crédits offerts.", "على الأقل عدد الأرصدة المهداة."))}
          {number("globalCap", "global_cap_credits", "100000", t("Au plus en tout", "الحد الأقصى الإجمالي"), t("Au moins la limite par entreprise.", "على الأقل حد المؤسسة الواحدة."))}
          {number("window", "window_days", "30", t("Limite comptée sur (jours)", "تُحسب الحدود على (أيام)"))}
          {number("cooldown", "cooldown_hours", "24", t("Attente entre deux récompenses (heures)", "المهلة بين مكافأتين (ساعات)"), undefined, 0)}
          {number("validity", "credit_validity_days", "365", t("Crédits valables (jours)", "صلاحية الأرصدة (أيام)"))}
          <Period locale={locale} id="rule" />
          <label className="ws-check ws-form__wide"><input type="checkbox" name="approval" value="yes" defaultChecked /><span>{t("Une personne donne son accord avant chaque récompense", "يوافق شخص قبل كل مكافأة")}</span></label>
          <Reason locale={locale} id="rule-reason" />
          <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Enregistrement…", "جارٍ الحفظ…") : t("Enregistrer la règle", "حفظ القاعدة")}</button><Feedback state={state} locale={locale} /></div>
        </form>
      </WorkspaceDisclosure>
    </>
  );
}

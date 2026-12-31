"use client";

import { useActionState } from "react";
import { BadgeCheck,CheckCircle2,Hourglass,Megaphone,Percent,Scale } from "lucide-react";
import type { FinanceApprovals,ApprovalRequest } from "@/modules/admin/data/finance-approvals/repository";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatCivilDay,formatDateCasablanca,formatDateTimeCasablanca,formatMinorAmount,shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { StableIdempotencyField } from "@/modules/shared/ui/stable-idempotency-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { decideApproval,reconcileForecast,recordForecast,requestApproval,type State } from "./actions";

const idle: State = { ok: false, message: "" };
const words = (locale: Locale) => (fr: string, ar: string) => (locale === "ar" ? ar : fr);

function Feedback({ state, locale }: { state: State; locale: Locale }) {
  if (!state.message) return null;
  const t = words(locale);
  const texts: Record<string, string> = {
    RECORDED: t("Enregistré.", "تم التسجيل."),
    VALIDATION: t("Vérifiez les champs, les dates et les montants.", "تحققوا من الحقول والتواريخ والمبالغ."),
    FORBIDDEN: t("Votre rôle ne permet pas cette action.", "صلاحيتكم لا تسمح بهذا الإجراء."),
    MISSION_NOT_FOUND: t("Cette mission n’est plus accessible.", "لم تعد هذه المهمة متاحة."),
    RULE_NOT_FOUND: t("Le contrat de cette mission ne porte aucune règle de commission.", "لا يتضمن عقد هذه المهمة أي قاعدة عمولة."),
  };
  return <p role={state.ok ? "status" : "alert"}>{texts[state.message] ?? t("L’opération n’a pas abouti. Réessayez.", "تعذر إتمام العملية. أعيدوا المحاولة.")}</p>;
}

function RequestCard({ locale, item, actorId }: { locale: Locale; item: ApprovalRequest; actorId: string }) {
  const t = words(locale), [state, action, busy] = useActionState(decideApproval, idle), waiting = item.status === "PENDING", fieldId = `approval-${item.id}`;
  return (
    <li>
      <div className="ws-cards__head">
        <h3>{item.title?.[locale] || (item.resource_type === "MARKETING_CAMPAIGN" ? t("Campagne marketing", "حملة تسويقية") : t("Autre demande", "طلب آخر"))}</h3>
        <span className="client-status-chip" data-tone={waiting ? "peach" : item.status === "REJECTED" ? "coral" : "mint"}>{waiting ? t("À décider", "في انتظار القرار") : localizeStatus(item.status, locale)}</span>
      </div>
      {item.amount_minor && item.currency ? <p className="ws-cards__price">{formatMinorAmount(item.amount_minor, item.currency, locale)}</p> : null}
      <dl className="ws-lines">
        <div><dt>{t("Objet", "الموضوع")}</dt><dd>{item.resource_type === "MARKETING_CAMPAIGN" ? t("Campagne marketing", "حملة تسويقية") : t("Autre", "أخرى")}</dd></div>
        {item.amount_minor ? null : <div><dt>{t("Montant", "المبلغ")}</dt><dd>{t("Sans montant", "دون مبلغ")}</dd></div>}
        <div><dt>{t("Demandé le", "طُلب في")}</dt><dd>{formatDateTimeCasablanca(item.requested_at, locale)}</dd></div>
        {item.decided_at ? <div><dt>{t("Décidé le", "قُرر في")}</dt><dd>{formatDateTimeCasablanca(item.decided_at, locale)}</dd></div> : null}
      </dl>
      {!waiting ? null : item.requested_by === actorId ? <p className="client-access-note">{t("Vous avez fait cette demande : une autre personne doit décider.", "أنتم من قدّم هذا الطلب: يجب أن يقرر شخص آخر.")}</p> : (
        <form action={action} className="ws-form">
          <StableIdempotencyField />
          <input type="hidden" name="requestSelection" value={`${item.id}|${item.row_version}`} />
          <WorkspaceField wide id={fieldId} label={t("Motif de votre décision", "سبب قراركم")}><textarea id={fieldId} name="reason" required minLength={3} maxLength={1000} rows={2} /></WorkspaceField>
          <div className="ws-form__foot">
            <button type="submit" name="decision" value="APPROVE" className="admin-primary-cta" disabled={busy}>{t("Approuver", "موافقة")}</button>
            <button type="submit" name="decision" value="REJECT" className="admin-soft-cta" disabled={busy}>{t("Refuser", "رفض")}</button>
            <Feedback state={state} locale={locale} />
          </div>
        </form>
      )}
    </li>
  );
}

export function FinanceApprovalPanel({ locale, actorId, data }: { locale: Locale; actorId: string; data: FinanceApprovals }) {
  const t = words(locale), waiting = data.requests.filter((item) => item.status === "PENDING"), decided = data.requests.filter((item) => item.status !== "PENDING");
  const [asked, ask, asking] = useActionState(requestApproval, idle), [planned, plan, planning] = useActionState(recordForecast, idle), [matched, match, matching] = useActionState(reconcileForecast, idle);
  const missionDates = new Map(data.missions.map((item) => [item.id, item.created_at]));
  const mission = (id: string) => { const at = missionDates.get(id); return `${at ? t(`Mission du ${formatDateCasablanca(at, locale)}`, `مهمة بتاريخ ${formatDateCasablanca(at, locale)}`) : t("Mission", "مهمة")} · ${shortReference(id)}`; };
  const choose = <option value="" disabled>{t("Choisir", "اختاروا")}</option>;
  return (
    <>
      <WorkspaceFigures title={t("Chiffres clés", "الأرقام الأساسية")} items={[
        { id: "waiting", label: t("Demandes à décider", "طلبات تنتظر القرار"), value: waiting.length, note: waiting.length ? undefined : t("Rien à décider", "لا قرار مطلوب"), tone: "peach", Icon: Hourglass },
        { id: "decided", label: t("Demandes décidées", "طلبات تم البت فيها"), value: decided.length, tone: "mint", Icon: BadgeCheck },
        { id: "forecasts", label: t("Prévisions de commission", "توقعات العمولة"), value: data.forecasts.length, tone: "violet", Icon: Percent },
      ]} />
      {waiting.length ? (
        <section className="client-card" aria-labelledby="approvals-waiting">
          <WorkspaceHeading id="approvals-waiting" Icon={Hourglass} tone="peach" title={t("À décider", "في انتظار القرار")} detail={t("Rien ne part tant qu’une demande n’est pas approuvée.", "لا يُنفذ شيء قبل الموافقة على الطلب.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Demandes à décider", "طلبات تنتظر القرار")} items={waiting.map((item) => <RequestCard key={item.id} locale={locale} item={item} actorId={actorId} />)} />
        </section>
      ) : <WorkspaceEmpty Icon={CheckCircle2} title={t("Aucune demande à décider", "لا يوجد طلب ينتظر القرار")} detail={t("Les campagnes marketing envoyées à l’approbation apparaissent ici.", "تظهر هنا الحملات التسويقية المرسلة للموافقة.")} />}
      {decided.length ? (
        <WorkspaceDisclosure id="decidees" Icon={BadgeCheck} tone="mint" title={t("Demandes déjà décidées", "طلبات تم البت فيها")} detail={t("De la plus récente à la plus ancienne.", "من الأحدث إلى الأقدم.")}>
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Demandes décidées", "طلبات تم البت فيها")} items={decided.map((item) => <RequestCard key={item.id} locale={locale} item={item} actorId={actorId} />)} />
        </WorkspaceDisclosure>
      ) : null}
      <WorkspaceDisclosure id="rapprochements" Icon={Megaphone} title={t("Demander l’approbation d’une campagne", "طلب الموافقة على حملة")} detail={data.campaigns.length ? t(data.campaigns.length > 1 ? `${data.campaigns.length} campagnes prêtes.` : "1 campagne prête.", `${data.campaigns.length} حملات جاهزة.`) : t("Aucune campagne prête pour le moment.", "لا توجد حملة جاهزة حالياً.")}>
        {data.campaigns.length ? (
          <form action={ask} className="ws-form">
            <StableIdempotencyField />
            <WorkspaceField wide id="approval-campaign" label={t("Campagne", "الحملة")}><select id="approval-campaign" name="campaignSelection" required defaultValue="">{choose}{data.campaigns.map((item) => <option key={item.id} value={`${item.id}|${item.row_version}`}>{locale === "ar" ? item.title_ar : item.title_fr}</option>)}</select></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={asking}>{t("Envoyer à l’approbation", "إرسال للموافقة")}</button><Feedback state={asked} locale={locale} /></div>
          </form>
        ) : <p>{t("Une campagne devient prête quand elle respecte les règles de contenu et de fréquence.", "تصبح الحملة جاهزة عندما تحترم قواعد المحتوى والوتيرة.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="commissions" Icon={Percent} title={t("Prévoir la commission d’une mission", "توقع عمولة مهمة")} detail={t("Le taux vient du contrat de la mission et ne se change pas ici.", "تأتي النسبة من عقد المهمة ولا تُغير هنا.")}>
        {data.missions.length ? (
          <form action={plan} className="ws-form">
            <StableIdempotencyField />
            <WorkspaceField wide id="forecast-mission" label={t("Mission", "المهمة")}><select id="forecast-mission" name="missionId" required defaultValue="">{choose}{data.missions.map((item) => <option key={item.id} value={item.id}>{mission(item.id)}</option>)}</select></WorkspaceField>
            <WorkspaceField id="forecast-start" label={t("Du", "من")}><input id="forecast-start" name="start" type="date" required /></WorkspaceField>
            <WorkspaceField id="forecast-end" label={t("Au", "إلى")}><input id="forecast-end" name="end" type="date" required /></WorkspaceField>
            <WorkspaceField id="forecast-gross" label={t("Montant prévu, hors TVA (MAD)", "المبلغ المتوقع دون الضريبة (درهم)")} hint={t("Exemple : 12 500 ou 12 500,50.", "مثال: 12500 أو 12500,50.")}><input id="forecast-gross" name="grossAmount" type="text" inputMode="decimal" dir="ltr" required aria-describedby="forecast-gross-hint" /></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={planning}>{t("Enregistrer la prévision", "حفظ التوقع")}</button><Feedback state={planned} locale={locale} /></div>
          </form>
        ) : <p>{t("Aucune mission en cours.", "لا توجد مهمة جارية.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="comparer" Icon={Scale} tone="mint" title={t("Comparer une prévision au montant réel", "مقارنة توقع بالمبلغ الفعلي")} detail={t("L’écart est enregistré avec votre motif.", "يُسجل الفارق مع السبب.")}>
        {data.forecasts.length && data.payables.length ? (
          <form action={match} className="ws-form">
            <StableIdempotencyField />
            <WorkspaceField id="match-forecast" label={t("Prévision", "التوقع")}><select id="match-forecast" name="forecastId" required defaultValue="">{choose}{data.forecasts.map((item) => <option key={item.id} value={item.id}>{mission(item.mission_id)} · {formatMinorAmount(item.estimated_commission_minor, item.currency, locale)} · {formatCivilDay(item.forecast_period_end, locale)}</option>)}</select></WorkspaceField>
            <WorkspaceField id="match-payable" label={t("Commission réelle", "العمولة الفعلية")}><select id="match-payable" name="payableEventId" required defaultValue="">{choose}{data.payables.map((item) => <option key={item.id} value={item.id}>{mission(item.mission_id)} · {formatMinorAmount(item.commission_amount_minor, item.currency, locale)} · {formatCivilDay(item.occurred_on, locale)}</option>)}</select></WorkspaceField>
            <WorkspaceField wide id="match-reason" label={t("Motif", "السبب")}><textarea id="match-reason" name="reason" required minLength={3} maxLength={1000} rows={2} /></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={matching}>{t("Enregistrer la comparaison", "حفظ المقارنة")}</button><Feedback state={matched} locale={locale} /></div>
          </form>
        ) : <p>{t("Il faut au moins une prévision et une commission réelle. La commission réelle arrive quand le client a payé une mission.", "يلزم توقع واحد وعمولة فعلية واحدة على الأقل. تصل العمولة الفعلية بعد دفع العميل لمهمة.")}</p>}
      </WorkspaceDisclosure>
    </>
  );
}

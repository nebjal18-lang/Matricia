"use client";

import { useActionState, useState } from "react";
import { UserRoundCheck } from "lucide-react";
import type { Replacement } from "@/modules/admin/data/spaces/replacement";
import { formatMinorAmount } from "@/modules/shared/lib/disputes/model";
import { errorReasonLabel, readableDate } from "@/modules/shared/lib/format/readable";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty, WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { activateReplacement, proposeReplacement, type ReplacementState } from "./replacement-actions";

const idle: ReplacementState = { status: "idle" };

/** After a confirmed non-conformity: propose another provider, then link the new mission. */
export function ReplacementPanel({ locale, caseId, replacement, commandKey }: { locale: Locale; caseId: string; replacement: Replacement; commandKey: string }) {
  const [proposal, propose, proposing] = useActionState(proposeReplacement, idle);
  const [activation, activate, activating] = useActionState(activateReplacement, idle);
  const [provider, setProvider] = useState("");
  const [price, setPrice] = useState("FRAMEWORK_RATE");
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const money = (value: string) => formatMinorAmount(value, replacement.currency, locale);
  const quotes = replacement.quotes.filter((quote) => quote.providerId === provider);
  const detail: Record<string, string> = {
    OPEN: t("Le travail n’était pas conforme. Choisissez qui reprend la mission.", "لم يكن العمل مطابقاً. اختاروا من سيتولى المهمة."),
    AWAITING_CLIENT_APPROVAL: t("Le remplaçant coûte plus cher. Le client doit accepter la différence.", "البديل أغلى. على العميل قبول الفرق."),
    APPROVED: t("Le remplaçant est accepté. Reliez sa nouvelle mission pour finir.", "تم قبول البديل. اربطوا مهمته الجديدة للإنهاء."),
    ACTIVATED: t("Le remplaçant a repris la mission.", "تولى البديل المهمة."),
    CANCELLED: t("Le remplacement a été annulé.", "أُلغي الاستبدال."),
  };
  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="caseId" value={caseId} />
      <input type="hidden" name="reassignmentId" value={replacement.id} />
      <input type="hidden" name="rowVersion" value={replacement.rowVersion} />
      <input type="hidden" name="idempotencyKey" value={commandKey} />
    </>
  );
  return (
    <section className="client-card client-stack" aria-labelledby="replacement">
      <WorkspaceHeading id="replacement" Icon={UserRoundCheck} tone="peach" title={t("Remplacer le sous-traitant", "استبدال المقاول")} detail={detail[replacement.status]} />
      <dl className="ws-lines">
        <div><dt>{t("Prix de départ", "السعر الأصلي")}</dt><dd dir="ltr">{money(replacement.originalCostMinor)}</dd></div>
        {replacement.proposedCostMinor ? <div><dt>{t("Prix du remplaçant", "سعر البديل")}</dt><dd dir="ltr">{money(replacement.proposedCostMinor)}</dd></div> : null}
      </dl>
      {replacement.status === "OPEN" ? (
        replacement.candidates.length ? (
          <form action={propose} className="ws-form">
            {hidden}
            <WorkspaceField id="replacement-provider" label={t("Remplaçant", "البديل")} hint={t("Seuls les sous-traitants qualifiés et disponibles sont listés.", "تُعرض فقط المقاولات المؤهلة والمتاحة.")}>
              <select id="replacement-provider" name="providerId" required value={provider} onChange={(event) => { setProvider(event.target.value); setPrice("FRAMEWORK_RATE"); }} aria-describedby="replacement-provider-hint">
                <option value="" disabled>{t("Choisir", "اختيار")}</option>
                {replacement.candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
              </select>
            </WorkspaceField>
            <WorkspaceField id="replacement-price" label={t("Son prix", "سعره")}>
              <select id="replacement-price" name="price" value={price} onChange={(event) => setPrice(event.target.value)} disabled={!provider}>
                <option value="FRAMEWORK_RATE">{t("Tarif déjà convenu avec lui", "سعر متفق عليه مسبقاً")}</option>
                {quotes.map((quote) => <option key={quote.id} value={quote.id}>{t("Son devis : ", "عرضه: ")}{money(quote.totalMinor)}</option>)}
              </select>
            </WorkspaceField>
            {price === "FRAMEWORK_RATE" ? (
              <WorkspaceField id="replacement-cost" label={t("Montant TTC en dirhams", "المبلغ مع الضريبة بالدرهم")}>
                <input id="replacement-cost" name="cost" inputMode="decimal" dir="ltr" required />
              </WorkspaceField>
            ) : null}
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta" disabled={proposing || !provider}>{proposing ? "…" : t("Proposer ce remplaçant", "اقتراح هذا البديل")}</button>
              <small>{t("S’il coûte plus cher, le client doit d’abord accepter.", "إذا كان أغلى، على العميل القبول أولاً.")}</small>
            </div>
            <Result state={proposal} locale={locale} />
          </form>
        ) : (
          <WorkspaceEmpty Icon={UserRoundCheck} title={t("Aucun remplaçant disponible", "لا يوجد بديل متاح")} detail={t("Aucun autre sous-traitant n’est qualifié et disponible pour ce service.", "لا يوجد مقاول آخر مؤهل ومتاح لهذه الخدمة.")} />
        )
      ) : null}
      {replacement.status === "APPROVED" ? (
        !replacement.appealClosed ? (
          <p className="client-access-note" role="status">{t("Vous pourrez finir quand le délai de recours sera passé", "يمكنكم الإنهاء بعد انقضاء أجل الطعن")}{replacement.appealDueAt ? ` : ${readableDate(replacement.appealDueAt, locale)}` : ""}.</p>
        ) : replacement.missions.length ? (
          <form action={activate} className="ws-form">
            {hidden}
            <WorkspaceField id="replacement-mission" label={t("Nouvelle mission", "المهمة الجديدة")} hint={t("Missions signées entre ce client et le remplaçant.", "المهام الموقعة بين هذا العميل والبديل.")} wide>
              <select id="replacement-mission" name="missionId" required defaultValue="" aria-describedby="replacement-mission-hint">
                <option value="" disabled>{t("Choisir", "اختيار")}</option>
                {replacement.missions.map((mission) => <option key={mission.id} value={mission.id}>{t("Mission créée le ", "مهمة أُنشئت في ")}{readableDate(mission.createdAt, locale)}</option>)}
              </select>
            </WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={activating}>{activating ? "…" : t("Terminer le remplacement", "إنهاء الاستبدال")}</button></div>
            <Result state={activation} locale={locale} />
          </form>
        ) : (
          <p className="client-access-note" role="status">{t("Le client et le remplaçant n’ont pas encore signé leur contrat. Revenez quand la mission existe.", "لم يوقع العميل والبديل عقدهما بعد. عودوا عند إنشاء المهمة.")}</p>
        )
      ) : null}
    </section>
  );
}

function Result({ state, locale }: { state: ReplacementState; locale: Locale }) {
  if (state.status === "idle") return null;
  const done = { CLIENT: ["Proposition envoyée au client : il doit accepter la différence de prix.", "أُرسل الاقتراح إلى العميل: عليه قبول فرق السعر."], APPROVED: ["Remplaçant enregistré.", "سُجل البديل."], ACTIVATED: ["Remplacement terminé.", "انتهى الاستبدال."] } as const;
  const index = locale === "ar" ? 1 : 0;
  return <p className="ws-form__status" role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? errorReasonLabel(state.reason, locale) : done[state.outcome][index]}</p>;
}

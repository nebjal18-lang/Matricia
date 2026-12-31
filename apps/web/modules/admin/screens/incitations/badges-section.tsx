"use client";

import { useActionState,useState } from "react";
import { Award,BadgeCheck,Hourglass,PencilLine,ScanSearch } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { basisPointsLabel } from "@/modules/admin/data/spaces/technical-labels";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { PercentInput } from "@/modules/shared/ui/percent-input";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { createPolicy,decideBadge,evaluateBadge } from "./actions";
import { CommandFields,Feedback,idle,NamedVersion,Period,Reason,text,words,type Row } from "./shared";

const DIMENSIONS: Readonly<Record<string, readonly [string, string]>> = {
  OVERALL: ["Note générale", "التقييم العام"], QUALITY: ["Qualité du travail", "جودة العمل"], DELIVERY: ["Respect des délais", "احترام الآجال"],
  COMPLIANCE: ["Dossier en règle", "سلامة الملف"], RESPONSIVENESS: ["Rapidité de réponse", "سرعة الرد"], SATISFACTION: ["Satisfaction des clients", "رضا العملاء"], FINANCE: ["Facturation", "الفوترة"],
};
const dimension = (code: string, locale: Locale) => DIMENSIONS[code]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "معيار آخر" : "Autre critère");
const named = (row: Row, locale: Locale) => (locale === "ar" ? text(row.label_ar) : text(row.label_fr)) || (locale === "ar" ? "شارة دون اسم" : "Badge sans nom");

export type BadgeEvaluation = { id: string; badge: string; provider: string; service: string; score: number; eligible: boolean; at: string; state: "WAITING" | "PUBLISHED" | "REVOKED"; key: string };

export function EvaluationsSection({ locale, evaluations }: { locale: Locale; evaluations: readonly BadgeEvaluation[] }) {
  const t = words(locale), waiting = evaluations.filter((item) => item.state === "WAITING"), decided = evaluations.filter((item) => item.state !== "WAITING");
  return (
    <>
      {waiting.length ? (
        <section className="client-card" aria-labelledby="badge-waiting">
          <WorkspaceHeading id="badge-waiting" Icon={Hourglass} tone="peach" title={t("Badges à décider", "شارات تنتظر القرار")} detail={t("Le calcul est fait. Une personne publie le badge, ou le laisse de côté.", "تم الحساب. ينشر شخص الشارة أو يتركها.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Badges à décider", "شارات تنتظر القرار")} items={waiting.map((item) => <EvaluationCard key={item.id} locale={locale} item={item} />)} />
        </section>
      ) : null}
      {decided.length ? (
        <section className="client-card" aria-labelledby="badge-decided">
          <WorkspaceHeading id="badge-decided" Icon={BadgeCheck} tone="mint" title={t("Badges décidés", "شارات تم القرار بشأنها")} detail={t("Un badge publié est visible sur la fiche du sous-traitant.", "تظهر الشارة المنشورة في بطاقة المقاول من الباطن.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Badges décidés", "شارات تم القرار بشأنها")} items={decided.map((item) => <EvaluationCard key={item.id} locale={locale} item={item} />)} />
        </section>
      ) : null}
    </>
  );
}

function EvaluationCard({ locale, item }: { locale: Locale; item: BadgeEvaluation }) {
  const t = words(locale), [state, action, pending] = useActionState(decideBadge, idle), published = item.state === "PUBLISHED", possible = published || item.eligible;
  const form = (
    <form action={action} className="ws-form">
      <CommandFields locale={locale} idempotencyKey={item.key} />
      <input type="hidden" name="evaluationId" value={item.id} /><input type="hidden" name="action" value={published ? "REVOKED" : "PUBLISHED"} />
      <Reason locale={locale} id={`badge-${item.id}`} name="rationale" min={10} label={published ? t("Pourquoi le retirer ?", "لماذا السحب؟") : t("Pourquoi le publier ?", "لماذا النشر؟")} />
      <div className="ws-form__foot"><button type="submit" className={published ? "admin-soft-cta" : "admin-primary-cta"} disabled={pending}>{published ? t("Retirer le badge", "سحب الشارة") : t("Publier le badge", "نشر الشارة")}</button><Feedback state={state} locale={locale} /></div>
    </form>
  );
  return (
    <li>
      <div className="ws-cards__head">
        <h3>{item.provider}</h3>
        <span className="client-status-chip" data-tone={published ? "mint" : item.state === "REVOKED" ? "coral" : item.eligible ? "sky" : "peach"}>{published ? t("Publié", "منشورة") : item.state === "REVOKED" ? t("Retiré", "مسحوبة") : item.eligible ? t("Seuil atteint", "بلغ الحد") : t("Seuil non atteint", "لم يبلغ الحد")}</span>
      </div>
      <dl className="ws-lines">
        <div><dt>{t("Badge", "الشارة")}</dt><dd>{item.badge}</dd></div>
        <div><dt>{t("Note obtenue", "النتيجة")}</dt><dd>{basisPointsLabel(item.score)}</dd></div>
        <div><dt>{t("Porte sur", "يخص")}</dt><dd>{item.service}</dd></div>
        <div><dt>{t("Calculé le", "حُسب في")}</dt><dd>{formatDateTimeCasablanca(item.at, locale)}</dd></div>
      </dl>
      {!possible ? <p className="client-access-note">{t("Un badge n’est publié que si le seuil est atteint.", "لا تُنشر الشارة إلا عند بلوغ الحد.")}</p>
        : item.state === "WAITING" ? form : <details className="ws-more"><summary className="client-text-link">{published ? t("Retirer ce badge", "سحب هذه الشارة") : t("Publier de nouveau", "إعادة النشر")}</summary>{form}</details>}
    </li>
  );
}

export function BadgesSection({ locale, policies, organizations, reputations, policyKey, evaluateKey }: {
  locale: Locale; policies: readonly Row[]; organizations: readonly { id: string; name: string }[]; reputations: readonly { id: string; label: string }[]; policyKey: string; evaluateKey: string;
}) {
  const t = words(locale), [choice, setChoice] = useState("");
  const [saved, save, saving] = useActionState(createPolicy, idle), [checked, check, checking] = useActionState(evaluateBadge, idle);
  const latest = [...new Map([...policies].sort((a, b) => Number(a.version_number) - Number(b.version_number)).map((policy) => [text(policy.badge_code), policy])).values()];
  const source = latest.find((policy) => text(policy.badge_code) === choice);
  return (
    <>
      {policies.length ? (
        <section className="client-card" aria-labelledby="badge-policies">
          <WorkspaceHeading id="badge-policies" Icon={Award} title={t("Badges proposés aux sous-traitants", "الشارات المتاحة للمقاولين من الباطن")} detail={t("La note à atteindre et le nombre de preuves demandé pour chaque badge.", "النتيجة المطلوبة وعدد الأدلة لكل شارة.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Badges proposés", "الشارات المتاحة")} items={policies.map((policy) => (
            <li key={text(policy.id)}>
              <div className="ws-cards__head"><h3>{named(policy, locale)}</h3><span className="client-status-chip" data-tone="violet">{dimension(text(policy.dimension), locale)}</span></div>
              <p className="ws-cards__price">{basisPointsLabel(Number(policy.minimum_basis_points))} <small>{t("au moins", "على الأقل")}</small></p>
              <dl className="ws-lines">
                <div><dt>{t("Preuves demandées", "الأدلة المطلوبة")}</dt><dd>{text(policy.minimum_evidence_count)}</dd></div>
                <div><dt>{t("Depuis le", "منذ")}</dt><dd>{formatDateTimeCasablanca(text(policy.effective_from), locale)}</dd></div>
                {policy.effective_until ? <div><dt>{t("Jusqu’au", "إلى غاية")}</dt><dd>{formatDateTimeCasablanca(text(policy.effective_until), locale)}</dd></div> : null}
              </dl>
            </li>
          ))} />
        </section>
      ) : <WorkspaceEmpty Icon={Award} title={t("Aucun badge proposé", "لا توجد شارات متاحة")} detail={t("Créez un premier badge ci-dessous : son nom, la note à atteindre et le nombre de preuves.", "أنشئوا أول شارة أدناه: اسمها والنتيجة المطلوبة وعدد الأدلة.")} />}
      <WorkspaceDisclosure id="verifier-badge" Icon={ScanSearch} tone="mint" title={t("Vérifier si un sous-traitant mérite un badge", "التحقق من استحقاق مقاول من الباطن لشارة")} detail={t("Compare sa réputation au seuil du badge. Rien n’est publié à cette étape.", "يقارن سمعته بحد الشارة. لا يُنشر شيء في هذه المرحلة.")}>
        {reputations.length && policies.length ? (
          <form action={check} className="ws-form">
            <CommandFields locale={locale} idempotencyKey={evaluateKey} />
            <WorkspaceField id="evaluate-reputation" label={t("Sous-traitant et réputation calculée", "المقاول من الباطن وسمعته المحسوبة")}>
              <select id="evaluate-reputation" name="reputationId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{reputations.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id="evaluate-policy" label={t("Badge", "الشارة")}>
              <select id="evaluate-policy" name="policyId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{policies.map((policy) => <option key={text(policy.id)} value={text(policy.id)}>{named(policy, locale)} · v{text(policy.version_number)}</option>)}</select>
            </WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={checking}>{checking ? t("Vérification…", "جارٍ التحقق…") : t("Vérifier", "تحقق")}</button><Feedback state={checked} locale={locale} /></div>
          </form>
        ) : <p>{policies.length ? t("Aucune réputation n’a encore été calculée. Commencez par « Recalculer une réputation » plus bas.", "لم تُحسب أي سمعة بعد. ابدأوا بخيار «إعادة حساب السمعة» أدناه.") : t("Créez d’abord un badge.", "أنشئوا شارة أولاً.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="nouveau-badge" Icon={PencilLine} title={t("Créer ou modifier un badge", "إنشاء أو تعديل شارة")} detail={t("Les badges déjà publiés gardent la règle de leur date.", "تحتفظ الشارات المنشورة بقاعدة تاريخها.")}>
        <form action={save} className="ws-form">
          <CommandFields locale={locale} idempotencyKey={policyKey} />
          <NamedVersion locale={locale} id="badge" choice={choice} onChoice={setChoice} createLabel={t("Créer un nouveau badge", "إنشاء شارة جديدة")} existing={latest.map((policy) => ({ code: text(policy.badge_code), label: named(policy, locale) }))} />
          <WorkspaceField id="badge-fr" label={t("Nom affiché en français", "الاسم المعروض بالفرنسية")}><input key={choice} id="badge-fr" name="labelFr" type="text" lang="fr" required minLength={3} maxLength={160} defaultValue={text(source?.label_fr)} /></WorkspaceField>
          <WorkspaceField id="badge-ar" label={t("Nom affiché en arabe", "الاسم المعروض بالعربية")}><input key={choice} id="badge-ar" name="labelAr" type="text" lang="ar" dir="rtl" required minLength={3} maxLength={160} defaultValue={text(source?.label_ar)} /></WorkspaceField>
          <WorkspaceField id="badge-dimension" label={t("Ce que le badge récompense", "ما تكافئه الشارة")}>
            <select key={choice} id="badge-dimension" name="dimension" required defaultValue={source ? text(source.dimension) : "OVERALL"}>{Object.keys(DIMENSIONS).map((code) => <option key={code} value={code}>{dimension(code, locale)}</option>)}</select>
          </WorkspaceField>
          <WorkspaceField id="badge-minimum" label={t("Note à atteindre", "النتيجة المطلوبة")}><PercentInput key={choice} id="badge-minimum" name="minimum" basisPoints={source ? Number(source.minimum_basis_points) : 8000} locale={locale} /></WorkspaceField>
          <WorkspaceField id="badge-evidence" label={t("Nombre de preuves demandé", "عدد الأدلة المطلوب")} hint={t("Missions, avis ou contrôles pris en compte.", "المهام أو التقييمات أو المراقبات المحتسبة.")}><input key={choice} id="badge-evidence" name="evidence" type="number" inputMode="numeric" min={1} step={1} required defaultValue={source ? text(source.minimum_evidence_count) : "5"} aria-describedby="badge-evidence-hint" /></WorkspaceField>
          <WorkspaceField id="badge-organization" label={t("Entreprise qui porte la décision", "المؤسسة المسؤولة عن القرار")} hint={t("La décision est inscrite dans son historique.", "يُسجل القرار في سجلها.")}><select id="badge-organization" name="organizationId" required defaultValue="" aria-describedby="badge-organization-hint"><option value="" disabled>{t("Choisir", "اختاروا")}</option>{organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></WorkspaceField>
          <Period locale={locale} id="badge" />
          <Reason locale={locale} id="badge-reason" />
          <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={saving}>{saving ? t("Enregistrement…", "جارٍ الحفظ…") : t("Enregistrer le badge", "حفظ الشارة")}</button><Feedback state={saved} locale={locale} /></div>
        </form>
      </WorkspaceDisclosure>
    </>
  );
}

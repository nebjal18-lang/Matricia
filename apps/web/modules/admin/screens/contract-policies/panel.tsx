"use client";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { formatDateTimeCasablanca,shortReference } from "@/modules/shared/lib/format/display";
import { useActionState,useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { manageContractPolicy } from "./actions";
import { basisPointsLabel,decisionLabel } from "@/modules/admin/data/spaces/technical-labels";
import type { ContractPolicyConsole,ContractPolicyState } from "./model";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { CheckCircle2,History,Hourglass,PencilLine,ScrollText } from "lucide-react";
import { Button } from "@/modules/shared/ui/button";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";

const labelClass = "grid min-w-0 content-start gap-2";
const selectClass = "min-h-11 w-full rounded-md border bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Policy = ContractPolicyConsole["policies"][number];

export function ContractPolicyPanel({
  locale,
  data,
  today,
  actorId,
  keys,
}: {
  locale: Locale;
  data: ContractPolicyConsole;
  /** Civil day in Morocco, YYYY-MM-DD. */ today: string;
  actorId: string;
  keys: Record<string, string>;
}) {
  const [state, action, pending] = useActionState(manageContractPolicy, { status: "idle" } as ContractPolicyState);
  const [kind, setKind] = useState("TEMPLATE"),
    [libraryId, setLibraryId] = useState("");
  const router = useRouter(),
    ar = locale === "ar",
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);
  const hidden = (key: string) => (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={key} />
    </>
  );
  const disputeDelays: Array<[string, "response_hours" | "urgent_response_hours" | "correction_business_days" | "review_business_days" | "appeal_hours", string]> = [
    ["responseHours", "response_hours", t("Délai de réponse (heures)", "أجل الرد (بالساعات)")],
    ["urgentResponseHours", "urgent_response_hours", t("Délai de réponse urgente (heures)", "أجل الرد المستعجل (بالساعات)")],
    ["correctionBusinessDays", "correction_business_days", t("Délai de correction (jours ouvrés)", "أجل التصحيح (أيام العمل)")],
    ["reviewBusinessDays", "review_business_days", t("Délai d’examen (jours ouvrés)", "أجل الفحص (أيام العمل)")],
    ["appealHours", "appeal_hours", t("Délai de recours (heures)", "أجل الطعن (بالساعات)")],
  ];
  const labels: Array<[string, string]> = [
    ["code", t("Code de politique", "رمز السياسة")],
    ["version", t("Version", "النسخة")],
    ["countryCode", t("Pays contractuel (ISO, deux lettres)", "بلد العقد (رمز من حرفين)")],
    ["titleFr", "Titre FR"],
    ["titleAr", "العنوان AR"],
    ["approvalReference", t("Référence juridique / décision réelle", "المرجع القانوني / القرار الفعلي")],
  ];
  const waiting = data.policies.filter((policy) => !policy.decision);
  const inForce = (policy: Policy) => policy.decision?.decision === "APPROVE" && policy.valid_from <= today && (!policy.valid_until || policy.valid_until >= today);
  const current = data.policies.filter(inForce),
    past = data.policies.filter((policy) => policy.decision && !inForce(policy));
  const card = (policy: Policy) => (
    <li key={policy.id}>
      <div className="ws-cards__head">
        <h3>{ar ? policy.title_ar : policy.title_fr}</h3>
        <span className="client-status-chip" data-tone={policy.decision?.decision === "APPROVE" ? "mint" : policy.decision ? "coral" : "peach"}>
          {policy.decision ? decisionLabel(policy.decision.decision, locale) : t("À approuver", "في انتظار الاعتماد")}
        </span>
      </div>
      <p>
        {policy.kind === "COMMISSION" ? t("Commission", "عمولة") : t("Modèle de contrat", "نموذج عقد")} · {[policy.country_code, policy.currency].filter(Boolean).join(" · ")} · {t("du", "من")}{" "}
        {formatCivilDay(policy.valid_from, locale)}{" "}
        {policy.valid_until ? (
          <>
            {t("au", "إلى")} {formatCivilDay(policy.valid_until, locale)}
          </>
        ) : (
          t("sans date de fin", "دون تاريخ انتهاء")
        )}
      </p>
      <details className="ws-more">
        <summary>{t("Référence et version", "المرجع والنسخة")}</summary>
        <p dir="ltr">
          {policy.code} · v{policy.version} · {policy.approval_reference} · {shortReference(policy.content_hash, 12)}
        </p>
      </details>
      {policy.data.clauses ? (
        <details className="ws-more" open={!policy.decision}>
          <summary>{t("Texte des clauses et règle de litige", "نص البنود وقاعدة النزاع")}</summary>
          <div className="grid gap-4 lg:grid-cols-2">
            <pre className="ws-legal" lang="fr">
              {policy.data.clauses.fr}
            </pre>
            <pre className="ws-legal" lang="ar" dir="rtl">
              {policy.data.clauses.ar}
            </pre>
            {policy.data.clauses.dispute_policy ? (
              <div className="lg:col-span-2">
                <h4>
                  {t("Règle de litige", "قاعدة النزاع")} · {String(policy.data.clauses.dispute_policy.version ?? "—")}
                </h4>
                <ul>
                  {disputeDelays.map(([name, key, label]) => (
                    <li key={name}>
                      {label} : {String(policy.data.clauses?.dispute_policy?.[key] ?? "—")}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="lg:col-span-2">
                {t("Aucune règle de litige : aucun litige ne pourra être ouvert sur les contrats créés avec ce modèle.", "لا توجد قاعدة نزاع: لا يمكن فتح أي نزاع على العقود المنشأة بهذا النموذج.")}
              </p>
            )}
          </div>
        </details>
      ) : (
        <p>
          {t("Commission", "العمولة")} : {policy.data.commission_basis_points === undefined ? "—" : basisPointsLabel(policy.data.commission_basis_points)}{" "}
          {t("du montant confirmé payé par le client", "من المبلغ المؤكد المدفوع من العميل")}
        </p>
      )}
      {policy.decision ? (
        <p>
          {policy.decision.reason} · {formatDateTimeCasablanca(policy.decision.decided_at, locale)}
        </p>
      ) : policy.created_by === actorId ? (
        <p>{t("Une autre personne doit approuver ce texte.", "بانتظار مسؤول اعتماد مخول آخر.")}</p>
      ) : (
        <form action={action} className="mt-3 grid gap-3">
          {hidden(keys[policy.id]!)}
          <input type="hidden" name="policyId" value={policy.id} />
          <label className={labelClass}>
            {t("Motif de décision", "سبب القرار")}
            <Textarea name="reason" required minLength={10} maxLength={2000} />
          </label>
          <label className="flex min-h-11 items-start gap-2 py-2">
            <input type="checkbox" name="reviewConfirmed" className="mt-1 size-4 shrink-0" />
            {t(
              "J’ai vérifié le texte FR/AR ou le taux, le périmètre, les dates et la référence juridique de cette version.",
              "تحققت من النص الفرنسي والعربي أو النسبة والنطاق والتواريخ والمرجع القانوني لهذه النسخة.",
            )}
          </label>
          <div className="ws-form__foot">
            <button type="submit" name="intent" value="approve" disabled={pending} className="admin-primary-cta">{t("Approuver cette version", "اعتماد هذه النسخة")}</button>
            <button type="submit" name="intent" value="reject" disabled={pending} className="admin-soft-cta">{t("Refuser", "رفض")}</button>
          </div>
        </form>
      )}
    </li>
  );
  return (
    <div className="client-page">
      <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
        {state.status === "success"
          ? t("C’est enregistré. Une proposition attend toujours l’accord d’une deuxième personne.", "تم التسجيل. يبقى المقترح بانتظار اعتماد مستقل.")
          : state.status === "error"
            ? state.reason === "OVERLAP"
              ? t("Une commission approuvée couvre déjà ces dates. Choisissez une date de début après elle.", "تغطي عمولة معتمدة هذه الفترة. أعدوا نسخة بديلة صريحة.")
              : t(
                  "Rien n’a été enregistré. Vérifiez les champs et votre connexion sécurisée ; celui qui propose ne peut pas approuver.",
                  "رُفض التنفيذ. تحققوا من البيانات والمصادقة والصلاحيات؛ لا يمكن للمؤلف اعتماد مقترحه.",
                )
            : ""}
      </p>
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          {
            id: "active",
            label: t("Textes en vigueur", "نصوص سارية"),
            value: current.length,
            note: current.length ? undefined : t("Aucun nouveau contrat ne peut être créé", "لا يمكن إنشاء أي عقد جديد"),
            tone: "mint",
            Icon: CheckCircle2,
          },
          {
            id: "waiting",
            label: t("À approuver", "في انتظار الاعتماد"),
            value: waiting.length,
            note: waiting.length ? undefined : t("Rien à décider", "لا قرار مطلوب"),
            tone: "peach",
            Icon: Hourglass,
          },
          { id: "past", label: t("Anciennes versions", "نسخ سابقة"), value: past.length, tone: "violet", Icon: History },
        ]}
      />
      {waiting.length ? (
        <section className="client-card" aria-labelledby="contract-waiting">
          <WorkspaceHeading
            id="contract-waiting"
            Icon={Hourglass}
            tone="peach"
            title={t("À approuver", "في انتظار الاعتماد")}
            detail={t("Lisez les deux langues avant de décider. Celui qui propose ne peut pas approuver.", "اقرؤوا اللغتين قبل القرار. لا يمكن لصاحب الاقتراح اعتماده.")}
          />
          <ul className="ws-cards" data-wide="true">
            {waiting.map(card)}
          </ul>
        </section>
      ) : null}
      {current.length ? (
        <section className="client-card" aria-labelledby="contract-current">
          <WorkspaceHeading
            id="contract-current"
            Icon={ScrollText}
            tone="mint"
            title={t("En vigueur aujourd’hui", "سارية اليوم")}
            detail={t("Un contrat garde pour toujours le texte en vigueur le jour de sa création.", "يحتفظ كل عقد دائماً بالنص الساري يوم إنشائه.")}
          />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Textes en vigueur", "نصوص سارية")} items={current.map(card)} />
        </section>
      ) : (
        <WorkspaceEmpty
          Icon={ScrollText}
          title={t("Aucun texte en vigueur", "لا يوجد نص سارٍ")}
          detail={t("Aucun nouveau contrat ne peut être créé tant qu’un modèle n’est pas approuvé ici.", "لا يمكن إنشاء أي عقد جديد ما لم يُعتمد نموذج هنا.")}
        />
      )}
      <WorkspaceDisclosure
        id="proposer"
        Icon={PencilLine}
        title={t("Proposer un texte ou une commission", "اقتراح نص أو عمولة")}
        detail={t("Une nouvelle version, en français et en arabe, à faire approuver par une autre personne.", "نسخة جديدة بالفرنسية والعربية، يعتمدها شخص آخر.")}
      >
        <form action={action} className="admin-form-grid">
          {hidden(keys.create!)}
          <input type="hidden" name="intent" value="create" />
          <label className={labelClass}>
            {t("Nature", "النوع")}
            <select className={selectClass} name="kind" value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="TEMPLATE">{t("Clauses contractuelles FR/AR", "بنود العقد بالفرنسية والعربية")}</option>
              <option value="COMMISSION">{t("Commission plateforme", "عمولة المنصة")}</option>
            </select>
          </label>
          <label className={labelClass}>
            {t("Bibliothèque", "المكتبة")}
            <select className={selectClass} name="libraryId" required value={libraryId} onChange={(event) => setLibraryId(event.target.value)}>
              <option value="">{t("Choisir", "اختيار")}</option>
              {data.libraries.map((library) => (
                <option key={library.id} value={library.id}>
                  {ar ? library.name_ar : library.name_fr}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            {t("Service", "الخدمة")}
            <select className={selectClass} name="serviceId" required={kind === "COMMISSION"}>
              <option value="">{kind === "COMMISSION" ? t("Choisir le service", "اختيار الخدمة") : t("Tous les services de cette bibliothèque", "كل خدمات هذه المكتبة")}</option>
              {data.services
                .filter((service) => service.library_id === libraryId)
                .map((service) => (
                  <option key={service.id} value={service.id}>
                    {ar ? service.name_ar : service.name_fr}
                  </option>
                ))}
            </select>
          </label>
          {labels.map(([name, label]) => (
            <label key={name} className={labelClass}>
              {label}
              <Input name={name} required maxLength={name === "approvalReference" ? 500 : 240} inputMode={name === "version" ? "numeric" : undefined} />
            </label>
          ))}
          <label className={labelClass}>
            {t("Date d’effet incluse", "تاريخ بدء السريان المشمول")}
            <Input type="date" name="validFrom" required />
          </label>
          <label className={labelClass}>
            {t("Date de fin exclue, facultative", "تاريخ الانتهاء غير المشمول، اختياري")}
            <Input type="date" name="validUntil" />
          </label>
          <label className={labelClass}>
            {t("Identifiant de la version remplacée, facultatif", "معرّف النسخة المستبدلة، اختياري")}
            <Input name="supersedes" />
          </label>
          {kind === "TEMPLATE" ? (
            <>
              <label className={labelClass}>
                Clauses intégrales FR
                <Textarea name="clausesFr" required minLength={10} maxLength={100000} rows={10} />
              </label>
              <label className={labelClass}>
                البنود الكاملة AR
                <Textarea name="clausesAr" dir="rtl" lang="ar" required minLength={10} maxLength={100000} rows={10} />
              </label>
              <fieldset className="admin-form-grid col-span-full min-w-0 border-t pt-4">
                <legend>{t("Règle de litige figée dans les contrats", "قاعدة النزاع المثبتة في العقود")}</legend>
                <p>{t("Aucun délai n’est prérempli. Saisissez les délais approuvés juridiquement.", "لا يوجد أجل معبأ مسبقاً. أدخلوا الآجال المعتمدة قانونياً.")}</p>
                <label className={labelClass}>
                  {t("Version de la règle de litige", "نسخة قاعدة النزاع")}
                  <Input name="disputeVersion" required maxLength={80} />
                </label>
                {disputeDelays.map(([name, , label]) => (
                  <label key={name} className={labelClass}>
                    {label}
                    <Input name={name} required inputMode="numeric" pattern="[1-9][0-9]{0,4}" />
                  </label>
                ))}
              </fieldset>
            </>
          ) : (
            <>
              <label className={labelClass}>
                {t("Commission en points de base (entier de 0 à 10 000)", "العمولة بنقاط الأساس (عدد صحيح من 0 إلى 10000)")}
                <Input name="basisPoints" required inputMode="numeric" pattern="[0-9]{1,5}" />
              </label>
              <label className={labelClass}>
                {t("Devise ISO", "رمز العملة")}
                <Input name="currency" required pattern="[A-Za-z]{3}" />
              </label>
              <p>
                {t(
                  "Base : montant confirmé reçu du Client. 100 points de base = 1 %. Aucun taux n’est prérempli.",
                  "الأساس: المبلغ المؤكد المحصل من العميل. 100 نقطة أساس = 1٪. لا توجد نسبة مُعبأة مسبقاً.",
                )}
              </p>
            </>
          )}
          <Button disabled={pending}>{t("Proposer pour approbation indépendante", "اقتراح للاعتماد المستقل")}</Button>
        </form>
      </WorkspaceDisclosure>
      {past.length ? (
        <WorkspaceDisclosure
          id="historique"
          Icon={History}
          tone="mint"
          title={t("Anciennes versions", "نسخ سابقة")}
          detail={t("Refusées, expirées ou prévues plus tard.", "مرفوضة أو منتهية أو مبرمجة لاحقاً.")}
        >
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Anciennes versions", "نسخ سابقة")} items={past.map(card)} />
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { formatDateCasablanca, humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import type { AssistedAction, DashboardTone, FranchiseDashboardModel } from "@/modules/franchise/data/home/dashboard-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const TONE_LABEL: Record<DashboardTone, [string, string]> = {
  critical: ["Urgent", "عاجل"],
  action: ["À faire", "للإنجاز"],
  info: ["Info", "معلومة"],
  done: ["À jour", "محدَّث"],
};

/** Guided action: the button plus a folded « Voir les étapes » guide, named after its action for screen readers. */
export function AssistedActionLink({ action, locale, primary = false, id }: { action: AssistedAction; locale: Locale; primary?: boolean; id: string }) {
  const ar = locale === "ar";
  return (
    <div className="franchise-assist">
      <Link href={action.href} className={primary ? "franchise-tool franchise-tool-primary" : "franchise-tool"} aria-describedby={`${id}-help`}>
        {action.label}
      </Link>
      <details className="franchise-assist-guide">
        <summary>{ar ? "الخطوات" : "Voir les étapes"}<span className="sr-only"> : {action.label}</span></summary>
        <p id={`${id}-help`}>{action.help}</p>
        <ol>
          {action.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </details>
    </div>
  );
}

export function FranchiseDashboardBoard({ locale, model, libraryName }: { locale: Locale; model: FranchiseDashboardModel; libraryName: string }) {
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const unavailableNote = (key: "CRM" | "GOVERNANCE" | "QUALITY") => model.unavailable.includes(key)
    ? <p className="client-access-note" role="status">{t("Ces données sont momentanément indisponibles. Rechargez la page pour réessayer.", "هذه البيانات غير متاحة مؤقتاً. أعيدوا تحميل الصفحة للمحاولة.")}</p>
    : null;

  // Activation steps already have their own block: do not repeat them in « À faire maintenant ».
  const activationShown = !model.activation.complete;
  const now = activationShown ? model.priorities.filter((item) => !item.key.startsWith("activation-")) : model.priorities;
  return (
    <main className="client-page franchise-dashboard">
      {!model.activation.complete ? (
        <section className="client-card franchise-dash-block" aria-labelledby="dash-activation">
          <h2 id="dash-activation">{t("Activation de votre franchise", "تفعيل امتيازكم")}</h2>
          <p className="franchise-dash-lead">{t(`Terminez ces étapes pour exploiter pleinement « ${libraryName} ».`, `أكملوا هذه الخطوات لاستغلال «${libraryName}» بالكامل.`)}</p>
          {unavailableNote("GOVERNANCE")}
          <ol className="franchise-checklist">
            {model.activation.steps.map((step) => (
              <li key={step.key} data-done={step.done ? "true" : undefined}>
                {step.done ? <CheckCircle2 aria-hidden className="size-5" /> : <Circle aria-hidden className="size-5" />}
                <span>
                  <strong>{step.title}</strong>
                  <small>{step.detail}</small>
                  <span className="sr-only">{step.done ? t("Terminé", "مكتمل") : t("À faire", "للإنجاز")}</span>
                </span>
                {step.action ? <AssistedActionLink action={step.action} locale={locale} id={`activation-${step.key}`} primary={/* one filled button: the first step still to do */ step.key === model.activation.steps.find((candidate) => !candidate.done && candidate.action)?.key} /> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="client-card franchise-dash-block franchise-home-now" aria-labelledby="dash-now">
        <h2 id="dash-now">{t("À faire maintenant", "ما يجب فعله الآن")}</h2>
        <ul className="franchise-dash-priorities">
          {now.map((item, index) => (
            <li key={item.key} data-tone={item.tone}>
              <span className="franchise-dash-badge" data-tone={item.tone}>{TONE_LABEL[item.tone][ar ? 1 : 0]}</span>
              <span className="franchise-dash-text">
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </span>
              <AssistedActionLink action={item.action} locale={locale} id={`priority-${item.key}`} primary={index === 0} />
            </li>
          ))}
        </ul>
        {now.length === 0 && activationShown ? <p className="franchise-dash-note">{t("Rien d'autre d'urgent : terminez d'abord les étapes d'activation ci-dessus.", "لا شيء عاجل آخر: أكملوا أولاً خطوات التفعيل أعلاه.")}</p> : null}
      </section>

      <section className="franchise-dash-metrics" aria-label={t("Indicateurs clés", "المؤشرات الرئيسية")}>
        {model.metrics.map((metric) => (
          <Link key={metric.key} href={metric.href} className="franchise-dash-metric" data-tone={metric.tone}>
            <small>{metric.label}</small>
            <strong dir="ltr">{metric.value}</strong>
            <span>{metric.hint}</span>
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        ))}
      </section>

      <section className="client-card franchise-dash-block" aria-labelledby="dash-library">
        <header className="franchise-dash-head">
          <h2 id="dash-library">{t("Ma bibliothèque", "مكتبتي")}</h2>
          <Link href={model.library.href} className="franchise-dash-more">{t("Tout voir", "عرض الكل")}</Link>
        </header>
        <dl className="franchise-dash-figures">
          <div><dt>{t("Services", "الخدمات")}</dt><dd dir="ltr">{model.library.services}</dd></div>
          <div><dt>{t("Questionnaires publiés", "استبيانات منشورة")}</dt><dd dir="ltr">{model.library.publishedQuestionnaires} / {model.library.questionnaires}</dd></div>
          <div><dt>{t("Questions", "الأسئلة")}</dt><dd dir="ltr">{model.library.questions}</dd></div>
          <div><dt>{t("Règles", "القواعد")}</dt><dd dir="ltr">{model.library.rules}</dd></div>
        </dl>
        <ol className="franchise-dash-versions" aria-label={t("Avancement des versions", "تقدّم النسخ")}>
          <li><strong dir="ltr">{model.library.versions.drafts}</strong> {t("brouillons", "مسودات")}</li>
          <li><strong dir="ltr">{model.library.versions.inReview}</strong> {t("en validation", "قيد المصادقة")}</li>
          <li><strong dir="ltr">{model.library.versions.returns}</strong> {t("à corriger", "للتصحيح")}</li>
          <li><strong dir="ltr">{model.library.versions.published}</strong> {t("publiés", "منشورة")}</li>
        </ol>
        {model.library.missing.length > 0 ? (
          <ul className="franchise-dash-missing">
            {model.library.missing.map((item) => <li key={item}>{item}</li>)}
          </ul>
        ) : <p className="franchise-dash-ok">{t("Votre bibliothèque est complète.", "مكتبتكم مكتملة.")}</p>}
        <div className="franchise-dash-actions">
          {model.library.actions.map((action, index) => <AssistedActionLink key={action.href} action={action} locale={locale} id={`library-${index}`} primary={index === 0} />)}
        </div>
        <p className="franchise-dash-note">{t("Les changements sensibles (financiers ou juridiques) sont validés par Matricia avant publication.", "التغييرات الحساسة (المالية أو القانونية) تصادق عليها Matricia قبل النشر.")}</p>
      </section>

      <section className="client-card franchise-dash-block" aria-labelledby="dash-score">
        <h2 id="dash-score">{t("Score de contrôle", "مؤشر المراقبة")}</h2>
        {unavailableNote("CRM")}
        {model.score ? (
          <>
            <p className="franchise-dash-score"><strong dir="ltr">{model.score.globalPercent}</strong> <span data-tone={model.score.healthTone}>{model.score.health}</span> <small>{model.score.period}</small></p>
            <ul className="franchise-dash-axes">
              {model.score.axes.map((axis) => <li key={axis.label} data-tone={axis.tone}><span>{axis.label}</span><strong dir="ltr">{axis.percent}</strong></li>)}
            </ul>
            {model.score.objectives.length > 0 ? (
              <>
                <h3>{t("Plan d'amélioration", "خطة التحسين")}</h3>
                <ul className="franchise-dash-objectives">
                  {model.score.objectives.map((objective) => (
                    <li key={objective.title} data-tone={objective.overdue ? "critical" : undefined}>
                      <strong>{objective.title}</strong>
                      <small><span dir="ltr">{objective.progress}</span> · {t("échéance", "الأجل")} <span>{humanizeIsoDatesInText(objective.dueOn, locale)}</span></small>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="franchise-dash-note">{t("Un score ne résilie jamais automatiquement une franchise : toute décision est humaine et motivée.", "لا يؤدي المؤشر أبداً إلى فسخ الامتياز تلقائياً: كل قرار بشري ومعلَّل.")}</p>
          </>
        ) : !model.unavailable.includes("CRM") ? (
          <p className="franchise-dash-empty">{t("Votre premier score sera calculé à la fin de la première période de mesure.", "سيُحتسب مؤشركم الأول في نهاية فترة القياس الأولى.")}</p>
        ) : null}
      </section>

      <div className="franchise-dash-columns">
        <section className="client-card franchise-dash-block" aria-labelledby="dash-network">
          <h2 id="dash-network">{t("Réseau et invitations", "الشبكة والدعوات")}</h2>
          {unavailableNote("CRM")}
          {model.network ? (
            <>
              <dl className="franchise-dash-figures">
                <div><dt>{t("Clients invités", "عملاء مدعوون")}</dt><dd dir="ltr">{model.network.clients}</dd></div>
                <div><dt>{t("Sous-traitants invités", "مقاولون مدعوون")}</dt><dd dir="ltr">{model.network.providers}</dd></div>
                <div><dt>{t("Inscrits", "مسجَّلون")}</dt><dd dir="ltr">{model.network.registered}</dd></div>
                <div><dt>{t("En attente", "معلّقة")}</dt><dd dir="ltr">{model.network.pendingInvitations}</dd></div>
              </dl>
              {model.network.staleInvitations > 0 ? <p className="franchise-dash-missing-line">{plural(model.network.staleInvitations, locale, { one: "{n} invitation sans réponse depuis plus de 7 jours.", other: "{n} invitations sans réponse depuis plus de 7 jours." }, { one: "دعوة واحدة دون رد منذ أكثر من 7 أيام.", two: "دعوتان دون رد منذ أكثر من 7 أيام.", few: "{n} دعوات دون رد منذ أكثر من 7 أيام.", other: "{n} دعوة دون رد منذ أكثر من 7 أيام." })}</p> : null}
              <div className="franchise-dash-actions">
                {model.network.actions.map((action, index) => <AssistedActionLink key={action.href} action={action} locale={locale} id={`network-${index}`} primary={index === 0} />)}
              </div>
            </>
          ) : null}
        </section>

        <section className="client-card franchise-dash-block" aria-labelledby="dash-ops">
          <h2 id="dash-ops">{t("Activité de vos clients", "نشاط عملائكم")}</h2>
          {unavailableNote("CRM")}
          {model.operations ? (
            <>
              <ol className="franchise-dash-funnel">
                {model.operations.stages.map((stage) => <li key={stage.label}><strong dir="ltr">{stage.count}</strong><span>{stage.label}</span></li>)}
              </ol>
              {model.operations.overdueFollowups > 0 ? <p className="franchise-dash-missing-line">{plural(model.operations.overdueFollowups, locale, { one: "{n} relance en retard.", other: "{n} relances en retard." }, { one: "متابعة واحدة متأخرة.", two: "متابعتان متأخرتان.", few: "{n} متابعات متأخرة.", other: "{n} متابعة متأخرة." })}</p> : null}
            </>
          ) : null}
        </section>
      </div>

      <section className="client-card franchise-dash-block" aria-labelledby="dash-finance">
        <h2 id="dash-finance">{t("Finance de la franchise", "مالية الامتياز")}</h2>
        {unavailableNote("GOVERNANCE")}
        {model.finance ? (
          <>
            {model.finance.period !== null ? (
              <dl className="franchise-dash-figures">
                <div><dt>{t("Base distribuable", "الأساس القابل للتوزيع")}</dt><dd dir="ltr">{model.finance.distributable ?? t("Non calculée", "غير محتسبة")}</dd></div>
                <div><dt>{t("Votre part", "حصتكم")}</dt><dd dir="ltr">{model.finance.franchiseeShare ?? t("Non calculée", "غير محتسبة")}{model.finance.sharePercent ? ` (${model.finance.sharePercent})` : ""}</dd></div>
                <div><dt>{t("Période", "الفترة")}</dt><dd>{model.finance.period}</dd></div>
              </dl>
            ) : (
              <p className="franchise-dash-empty">{t("Aucune période clôturée pour l'instant : votre part apparaîtra après la première clôture. Les commissions de vos missions payées sont détaillées dans Finance dès leur répartition.", "لا توجد فترة مُغلقة بعد: ستظهر حصتكم بعد أول إغلاق. تُفصَّل عمولات مهامكم المؤداة في المالية فور توزيعها.")}</p>
            )}
            <p className="franchise-dash-figure-line">
              <strong>{t("Droit d'entrée", "رسم الدخول")}</strong>{" "}
              {model.finance.exempt ? t("non applicable (franchise IT)", "غير مطبَّق (امتياز تقنية المعلومات)") : model.finance.entryFee ? <><bdi dir="ltr">{model.finance.entryFee.remaining}</bdi> {t("restant", "متبقٍّ")} · {model.finance.entryFee.mode} <small className="franchise-dash-note">{t("Montant provisoire, calcul à valider par la Finance.", "مبلغ مؤقت، الحساب في انتظار مصادقة المالية.")}</small></> : t("aucun échéancier ouvert", "لا جدول أقساط مفتوح")}
            </p>
            <p className="franchise-dash-note">{t("Montants calculés par le moteur financier versionné de Matricia ; lecture seule.", "مبالغ يحتسبها المحرك المالي المُرقَّم لـ Matricia؛ للاطلاع فقط.")}</p>
            <Link href={model.finance.href} className="franchise-dash-more">{t("Ouvrir la finance", "فتح المالية")}</Link>
          </>
        ) : null}
      </section>

      <section className="client-card franchise-dash-block" aria-labelledby="dash-recent">
        <h2 id="dash-recent">{t("Activité récente", "النشاط الأخير")}</h2>
        {model.recent.length > 0 ? (
          <ul className="franchise-dash-recent">
            {model.recent.map((item) => <li key={item.id}><strong>{item.title}</strong><span>{item.detail}{item.count > 1 ? <> <bdi dir="ltr">× {item.count}</bdi></> : null}</span><time dateTime={item.at}>{formatDateCasablanca(item.at, locale)}</time></li>)}
          </ul>
        ) : <p className="franchise-dash-empty">{t("Aucune activité pour l'instant. Invitez vos premiers contacts pour démarrer.", "لا نشاط بعد. ادعوا جهات اتصالكم الأولى للبدء.")}</p>}
      </section>
    </main>
  );
}

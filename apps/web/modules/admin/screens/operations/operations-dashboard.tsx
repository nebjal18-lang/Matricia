import { minutesInWords } from "@/modules/shared/lib/format/duration";
import { Banknote,Bell,FileSearch,HeartPulse,ListChecks,Megaphone,Send,TriangleAlert,Undo2,Wrench } from "lucide-react";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { auditWords } from "@/modules/admin/data/audit/words";
import Link from "@/modules/shared/ui/intent-link";
import { SubscriptionCredits } from "./subscription-credits";
import { PaymentReceipts } from "./payment-receipts";
import { MediaAssetForm,MediaInvestigationForm } from "./media-forms";
import { randomUUID } from "node:crypto";
import { SocialVerificationForm } from "./social-verification-form";
import { RefundForm,RefundReconciliationForm } from "./refund-forms";
import { ReplayForm } from "./replay-forms";
import { casablancaDateFormat,shortReference, formatMinorAmount } from "@/modules/shared/lib/format/display";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { AdminOperationsDashboard,SafeAuditEvent } from "@/modules/admin/data/operations/model";
import type { AdminOperationsMessages } from "./messages";

function channelLabel(channel: string, locale: "fr" | "ar") {
  const key = channel.toUpperCase();
  if (key === "LINKEDIN") return "LinkedIn";
  if (key === "FACEBOOK") return "Facebook";
  if (key === "INSTAGRAM") return "Instagram";
  if (key === "REELS") return locale === "ar" ? "ريلز" : "Reels";
  return channel;
}
function humanizeCode(value: string, locale: "fr" | "ar") {
  const localized = localizeStatus(value, locale);
  if (localized !== value) return localized;
  return auditWords(value, locale);
}
function mediaStatus(state: string, locale: "fr" | "ar") {
  const labels: Record<string, readonly [string, string]> = {
    ASSET_REQUIRED: ["Média attendu", "بانتظار الملف"],
    FREEZING: ["Conservation de la copie approuvée", "حفظ النسخة المعتمدة"],
    READY: ["Préparation autorisée", "التحضير مصرح به"],
    CREATE_STARTED: ["Création du conteneur en cours", "جارٍ إنشاء الحاوية"],
    CONTAINER_CREATED: ["Conteneur enregistré", "تم تسجيل الحاوية"],
    PROCESSING: ["Traitement média chez le fournisseur", "معالجة الوسائط لدى المزود"],
    READY_TO_PUBLISH: ["Média prêt à publier", "الملف جاهز للنشر"],
    PUBLISH_STARTED: ["Publication en cours de confirmation", "النشر قيد التأكيد"],
    VERIFYING: ["Vérification native en cours", "جارٍ التحقق الأصلي"],
    PUBLISHED: ["Publication vérifiée", "تم التحقق من النشر"],
    UNKNOWN: ["Investigation requise", "التحقيق مطلوب"],
    FAILED: ["Échec confirmé", "فشل مؤكد"],
  };
  return labels[state]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "حالة غير معروفة" : "État non reconnu");
}
function refundStatus(status: string, locale: "fr" | "ar") {
  const labels: Record<string, readonly [string, string]> = {
    PENDING_APPROVAL: ["À approuver", "بانتظار الموافقة"],
    AUTHORIZED: ["Autorisé", "مصرّح به"],
    SENDING: ["Résultat en attente", "النتيجة قيد الانتظار"],
    AWAITING_WEBHOOK: ["Confirmation fournisseur attendue", "بانتظار تأكيد المزود"],
    CONFIRMED: ["Confirmé", "مؤكد"],
    RECONCILIATION_REQUIRED: ["Rapprochement requis", "المصالحة مطلوبة"],
    CANCELLED: ["Annulé", "ملغى"],
    REJECTED: ["Refusé", "مرفوض"],
  };
  return labels[status]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "حالة غير معروفة" : "État non reconnu");
}

function signalLabel(signal: SafeAuditEvent["signal"], m: AdminOperationsMessages) {
  return signal === "NOTIFICATION" ? m.notification : signal === "DEAD_LETTER" ? m.deadLetter : signal === "OUTBOX" ? m.outboxSignal : m.general;
}

export function OperationsDashboard({ dashboard, locale, messages: m, signal }: { dashboard: AdminOperationsDashboard; locale: "fr" | "ar"; messages: AdminOperationsMessages; /** Only this kind of event. */ signal?: SafeAuditEvent["signal"] | undefined }) {
  const formatter = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" });
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const deadLetters = dashboard.operational?.deadLetters ?? [], replays = dashboard.operational?.replayRequests ?? [], repairs = deadLetters.length + replays.length;
  const events = signal ? dashboard.events.filter((event) => event.signal === signal) : dashboard.events;
  const filters = (["DEAD_LETTER", "OUTBOX", "NOTIFICATION"] as const).filter((item) => item === signal || dashboard.events.some((event) => event.signal === item));
  return (
    <>
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "repairs", label: m.deadLetterSignals, value: Math.max(repairs, dashboard.summary.deadLetterSignals), tone: repairs || dashboard.summary.deadLetterSignals ? "coral" : "mint", Icon: TriangleAlert },
          { id: "notifications", label: m.notificationSignals, value: dashboard.summary.notificationSignals, tone: "violet", Icon: Bell },
          { id: "outbox", label: m.outboxSignals, value: dashboard.summary.outboxSignals, tone: "peach", Icon: Send },
          { id: "events", label: m.auditedEvents, value: dashboard.summary.auditedEvents, tone: "mint", Icon: ListChecks },
        ]}
      />
      <section id="webhooks" className="client-card scroll-mt-24" aria-labelledby="operations-repairs">
        <WorkspaceHeading id="operations-repairs" Icon={Wrench} tone={repairs ? "coral" : "mint"} title={t("Envois à relancer", "إرسالات لإعادة المحاولة")} detail={t("Un administrateur demande la relance, un autre l’approuve.", "يطلب مسؤول إعادة المحاولة ويوافق عليها مسؤول آخر.")} />
        {repairs === 0 ? (
          <p>{t("Aucun envoi bloqué.", "لا يوجد إرسال متوقف.")}</p>
        ) : (
          <ul className="ws-cards">
            {deadLetters.map((event) => (
              <li key={event.id}>
                <div className="ws-cards__head">
                  <h3>{humanizeCode(event.event_type, locale)}</h3>
                  <span className="client-status-chip" data-tone="coral">
                    {t("Bloqué", "متوقف")}
                  </span>
                </div>
                <dl className="ws-lines">
                  <div>
                    <dt>{t("Cause", "السبب")}</dt>
                    <dd>{event.last_error_code ? humanizeCode(event.last_error_code, locale) : t("Non précisée", "غير محدد")}</dd>
                  </div>
                  <div>
                    <dt>{t("Essais", "المحاولات")}</dt>
                    <dd>{event.attempt_count}</dd>
                  </div>
                </dl>
                {dashboard.capabilities.actions && event.replayable ? <ReplayForm initialKey={randomUUID()} locale={locale} eventId={event.id} /> : <p>{t("Vérifiez d’abord si l’envoi est arrivé : il ne peut pas être relancé tel quel.", "تحققوا أولاً من وصول الإرسال: لا يمكن إعادته كما هو.")}</p>}
              </li>
            ))}
            {replays.map((request) => (
              <li key={request.id}>
                <div className="ws-cards__head">
                  <h3>{t("Relance demandée", "إعادة محاولة مطلوبة")}</h3>
                  <span className="client-status-chip" data-tone="peach">
                    {t("À approuver", "في انتظار الموافقة")}
                  </span>
                </div>
                <p>{request.reason}</p>
                {request.canApprove ? <ReplayForm initialKey={randomUUID()} locale={locale} requestId={request.id} /> : <p>{t("Un autre administrateur doit approuver.", "يجب أن يوافق مسؤول آخر.")}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section id="outbox" className="client-card scroll-mt-24" aria-labelledby="latest-audit-events">
        <WorkspaceHeading id="latest-audit-events" Icon={ListChecks} title={m.latestEvents} detail={t("Ce que la plateforme a fait toute seule.", "ما قامت به المنصة تلقائياً.")}>
          <Link className="admin-soft-cta" href={`/${locale}/administration/audit`}>
            {t("Ouvrir le journal d’audit", "فتح سجل التدقيق")}
          </Link>
        </WorkspaceHeading>
        {filters.length ? (
          <nav className="client-tabs" aria-label={t("Type d’événement", "نوع الحدث")}>
            <Link href={`/${locale}/administration/operations#outbox`} aria-current={signal ? undefined : "page"}>
              {t("Tous", "الكل")}
            </Link>
            {filters.map((item) => (
              <Link key={item} href={`/${locale}/administration/operations?type=${item}#outbox`} aria-current={signal === item ? "page" : undefined}>
                {signalLabel(item, m)}
              </Link>
            ))}
          </nav>
        ) : null}
        {events.length === 0 ? (
          <p>{m.noEvents}</p>
        ) : (
          <PagedTable
            locale={locale}
            label={m.latestEvents}
            className="client-space-table"
            head={
              <thead>
                <tr>
                  <th>{t("Quand", "متى")}</th>
                  <th>{t("Événement", "الحدث")}</th>
                  <th>{t("Concerne", "يخص")}</th>
                  <th>{t("Fait par", "من طرف")}</th>
                  <th>{t("Type", "النوع")}</th>
                </tr>
              </thead>
            }
            rows={events.map((event) => (
              <tr key={event.id}>
                <td>
                  <time dateTime={event.occurredAt}>{formatter.format(new Date(event.occurredAt))}</time>
                </td>
                <td>
                  <strong>{humanizeCode(event.action, locale)}</strong>
                </td>
                <td>{humanizeCode(event.resourceType, locale)}</td>
                <td>{humanizeCode(event.actorType, locale)}</td>
                <td>
                  <span className="client-status-chip" data-tone={event.signal === "DEAD_LETTER" ? "coral" : event.signal === "GENERAL" ? "sky" : "violet"}>
                    {signalLabel(event.signal, m)}
                  </span>
                </td>
              </tr>
            ))}
          />
        )}
      </section>
      <WorkspaceDisclosure id="paiements" Icon={Banknote} tone="mint" title={t("Paiements à vérifier", "مدفوعات للتحقق")} detail={t("Paiements en ligne en attente et crédits d’abonnement du mois.", "المدفوعات الإلكترونية المعلقة وأرصدة الاشتراك الشهرية.")}>
        <div className="client-stack">
          <PaymentReceipts locale={locale} />
          <SubscriptionCredits locale={locale} />
        </div>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="remboursements" Icon={Undo2} tone="peach" title={t("Remboursements PayPal", "استرداد مدفوعات PayPal")} detail={dashboard.refunds?.requests.length ? t(`${dashboard.refunds.requests.length} demande(s).`, `عدد الطلبات: ${dashboard.refunds.requests.length}.`) : t("Un autre responsable financier approuve chaque remboursement.", "يوافق مسؤول مالي آخر على كل استرداد.")}>
        <div className="client-stack">
            {!dashboard.refunds?.payments.length ? <p>{locale === "ar" ? "لا توجد دفعة PayPal مسجلة." : "Aucun paiement PayPal enregistré."}</p> : null}
            {dashboard.refunds?.payments.map((payment) => (
              <article key={payment.id} className="ws-panel">
                <h3 className="font-semibold">
                  {locale === "ar" ? "دفعة" : "Paiement"} #{payment.id}
                </h3>
                <p dir="ltr">
                  {formatMinorAmount(payment.amount_minor, payment.currency, locale)} · {locale === "ar" ? "مسترد" : "Remboursé"}{" "}
                  {formatMinorAmount(payment.refunded_minor, payment.currency, locale)}
                </p>
                {dashboard.refunds?.canAct && BigInt(payment.refunded_minor) < BigInt(payment.amount_minor) ? (
                  <RefundForm initialKey={randomUUID()} locale={locale} paymentId={payment.id} currency={payment.currency} />
                ) : null}
              </article>
            ))}
            {dashboard.refunds?.requests.map((request) => (
              <article key={request.id} className="ws-panel">
                <p dir="ltr">
                  #{request.payment_event_id} · {formatMinorAmount(request.amount_minor, request.currency, locale)} · {refundStatus(request.status, locale)}
                </p>
                <p>{request.reason}</p>
                {request.status === "PENDING_APPROVAL" && request.other_requester && dashboard.refunds?.canAct ? <RefundForm initialKey={randomUUID()} locale={locale} requestId={request.id} /> : null}
                {["SENDING", "RECONCILIATION_REQUIRED", "AWAITING_WEBHOOK"].includes(request.status) && dashboard.refunds?.canAct ? (
                  <RefundReconciliationForm initialKey={randomUUID()} locale={locale} refundRequestId={request.id} />
                ) : null}
              </article>
            ))}
            {dashboard.refunds?.reconciliations.map((request) => (
              <article key={request.id} className="ws-panel">
                <p dir="ltr">
                  {request.provider_refund_id} · {refundStatus(request.status, locale)}
                </p>
                <p>{request.reason}</p>
                {request.status === "PENDING_APPROVAL" && request.other_requester && dashboard.refunds?.canAct ? (
                  <RefundReconciliationForm initialKey={randomUUID()} locale={locale} reconciliationId={request.id} />
                ) : null}
              </article>
            ))}
        </div>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="publications" Icon={Megaphone} title={t("Publications à vérifier", "منشورات للتحقق")} detail={t("LinkedIn et Facebook : la plateforme vérifie si la publication est bien partie. Elle ne republie jamais.", "لينكدإن وفيسبوك: تتحقق المنصة من نشر المحتوى ولا تعيد النشر أبداً.")}>
        <div className="client-stack">
            {!dashboard.social?.jobs.length ? (
              <p>{t("Aucune publication à vérifier.", "لا يوجد منشور للتحقق.")}</p>
            ) : (
              dashboard.social.jobs.map((job) => (
                <article key={job.id} className="ws-panel">
                  <h3>
                    {humanizeCode(job.provider, locale)} · {channelLabel(job.channel, locale)}
                  </h3>
                  {dashboard.capabilities.actions && ["LINKEDIN", "FACEBOOK"].includes(job.channel) ? (
                    <SocialVerificationForm initialKey={randomUUID()} locale={locale} jobId={job.id} />
                  ) : (
                    <p>{locale === "ar" ? "إثبات الوسائط الأصلي مطلوب. لا تتم إعادة المحاولة تلقائياً." : "Une preuve native du média est requise. Aucun renvoi automatique."}</p>
                  )}
                </article>
              ))
            )}
            {dashboard.social?.requests.map((request) => (
              <p key={request.id}>
                {request.status === "CONFIRMED"
                  ? locale === "ar"
                    ? "تم التحقق من المنشور الموجود."
                    : "Publication existante vérifiée."
                  : locale === "ar"
                    ? "بانتظار إثبات المزود؛ لا توجد إعادة نشر."
                    : "Preuve fournisseur en attente ; aucune republication."}
              </p>
            ))}
        </div>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="fichiers" Icon={FileSearch} tone="mint" title={t("Contrôle des fichiers", "فحص الملفات")} detail={t("Chaque fichier reçu passe à l’antivirus avant d’être ouvert.", "يمر كل ملف مستلم عبر مكافح الفيروسات قبل فتحه.")}>
        <div className="client-stack">
          <section id="medias" className="ws-panel scroll-mt-24">
            <h3>{locale === "ar" ? "تنفيذ وسائط Instagram وReels" : "Exécution Instagram et Reels"}</h3>
            <p>
              {locale === "ar"
                ? "يُحفظ الملف والخطوات قبل الاتصال بالمزود. بعد نتيجة غامضة، يقتصر العمل على التحقق الأصلي والتحقيق دون إعادة إرسال."
                : "Le fichier exact et chaque étape sont conservés avant les appels au fournisseur. Une issue ambiguë autorise uniquement les lectures natives et une investigation, sans nouvel envoi."}
            </p>
            {dashboard.media?.jobs.map((job) => (
              <article key={job.id} className="space-y-3 rounded border p-3">
                <h3>
                  {channelLabel(job.channel, locale)} · <span dir="ltr">{shortReference(job.id)}</span>
                </h3>
                {job.asset_ready ? (
                  <p>{locale === "ar" ? "تم التحقق من الملف المعتمد." : "Média approuvé et vérifié."}</p>
                ) : dashboard.capabilities.actions ? (
                  <MediaAssetForm jobId={job.id} channel={job.channel} locale={locale} />
                ) : (
                  <p>{locale === "ar" ? "بانتظار الملف المعتمد." : "Média approuvé attendu."}</p>
                )}
              </article>
            ))}
            {dashboard.media?.executions.map((execution) => (
              <article key={execution.id} className="space-y-3 rounded border p-3">
                <p>
                  <span dir="ltr">{shortReference(execution.job_id)}</span> · {mediaStatus(execution.state, locale)}
                </p>
                {execution.error_code ? <p>{humanizeCode(execution.error_code, locale)}</p> : null}
                {execution.investigation_status ? <p>{locale === "ar" ? "مهمة تحقيق محفوظة." : "Investigation enregistrée."}</p> : null}
                {dashboard.capabilities.actions && ["UNKNOWN", "VERIFYING", "PROCESSING"].includes(execution.state) ? <MediaInvestigationForm executionId={execution.id} locale={locale} /> : null}
              </article>
            ))}
          </section>
          <section id="pieces-messagerie" className="ws-panel scroll-mt-24">
            <h3>{locale === "ar" ? "فحص مرفقات الرسائل" : "Pièces jointes des messages"}</h3>
            <p>
              {locale === "ar"
                ? "لا تظهر هنا محتويات الملفات أو هويات المرسلين. الإخفاق النهائي يتطلب معالجة السبب ثم استبدال الملف من صاحبه؛ لا تُقبل المرفقات بفحص مفقود."
                : "Les contenus et les identités des expéditeurs restent privés. Un échec définitif exige de corriger la cause puis de faire remplacer le fichier par son auteur. Une pièce sans analyse valide reste indisponible."}
            </p>
            {!dashboard.attachmentScans?.length ? (
              <p>{locale === "ar" ? "لا توجد ملفات في قائمة الفحص." : "Aucun fichier dans la file d’analyse."}</p>
            ) : (
              dashboard.attachmentScans.map((row) => {
                const labels: Record<string, readonly [string, string]> = {
                  PENDING: ["En attente", "بانتظار الفحص"],
                  RETRY_PENDING: ["Nouvel essai prévu", "محاولة مجدولة"],
                  DEAD_LETTER: ["À réparer", "معالجة الإخفاق مطلوبة"],
                  CLEAN: ["Analyse valide", "فحص صالح"],
                  REJECTED: ["Refusé, mis à l’écart", "حجر"],
                  HISTORICAL_ERROR: ["Anciens échecs classés", "إخفاقات مؤرشفة دون انتظار نشط"],
                };
                return (
                  <p key={row.status}>
                    <strong>{labels[row.status]?.[locale === "ar" ? 1 : 0] ?? localizeStatus(row.status, locale)}</strong> · {row.count}
                    {!["CLEAN", "REJECTED", "HISTORICAL_ERROR"].includes(row.status)
                      ? ` · ${t("le plus ancien attend depuis", "أقدمها ينتظر منذ")} ${minutesInWords(Math.max(1, Math.round(Number(row.oldest_seconds) / 60)), locale)}`
                      : null}
                  </p>
                );
              })
            )}
          </section>
          <section id="privacy-file-scans" className="ws-panel scroll-mt-24">
            <h3>{locale === "ar" ? "فحص مكافحة الفيروسات لملفات طلبات البيانات" : "Fichiers des demandes de données"}</h3>
            <p>
              {locale === "ar"
                ? "الفحص النظيف يخص مكافحة الفيروسات فقط. تبقى مراجعة التنقيح والتسليم خطوتين مستقلتين."
                : "Un résultat antivirus valide ne confirme pas l’expurgation. La revue et la remise restent des étapes distinctes."}
            </p>
            {!dashboard.privacyFileScans?.available ? (
              <p role="status">{locale === "ar" ? "تعذر تحميل حالة قائمة الفحص. لا يمكن تأكيد خلوها من الأخطاء." : "État de la file indisponible ; l’absence d’erreur ne peut pas être confirmée."}</p>
            ) : !dashboard.privacyFileScans.rows.length ? (
              <p>{locale === "ar" ? "لا توجد ملفات في قائمة الفحص." : "Aucun fichier dans la file d’analyse."}</p>
            ) : (
              dashboard.privacyFileScans.rows.map((row) => {
                const labels: Record<string, readonly [string, string]> = {
                  PENDING: ["En attente", "بانتظار الفحص"],
                  RETRY_PENDING: ["Nouvel essai prévu", "محاولة مجدولة"],
                  DEAD_LETTER: ["À réparer", "معالجة الإخفاق مطلوبة"],
                  CLEAN: ["Antivirus valide", "فحص مكافحة الفيروسات صالح"],
                  REJECTED: ["Refusé, mis à l’écart", "حجر"],
                  HISTORICAL_ERROR: ["Anciens échecs classés", "إخفاقات مؤرشفة دون انتظار نشط"],
                };
                return (
                  <p key={row.status}>
                    <strong>{labels[row.status]?.[locale === "ar" ? 1 : 0] ?? localizeStatus(row.status, locale)}</strong> · {row.count}
                    {!["CLEAN", "REJECTED", "HISTORICAL_ERROR"].includes(row.status)
                      ? ` · ${t("le plus ancien attend depuis", "أقدمها ينتظر منذ")} ${minutesInWords(Math.max(1, Math.round(Number(row.oldest_seconds) / 60)), locale)}`
                      : null}
                  </p>
                );
              })
            )}
          </section>
        </div>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="sante" Icon={HeartPulse} tone="coral" title={t("État des services", "حالة الخدمات")} detail={t("Les tâches automatiques et leur dernier signe de vie.", "المهام التلقائية وآخر إشارة منها.")}>
        <div className="client-stack">
            {!dashboard.operational?.heartbeats.length ? (
              <p>{t("Aucun service n’a encore donné signe de vie.", "لم ترسل أي خدمة إشارة بعد.")}</p>
            ) : (
              <ul className="ws-cards">
                {dashboard.operational.heartbeats.map((heartbeat) => (
                  <li key={heartbeat.service}>
                    <div className="ws-cards__head">
                      <h3>{humanizeCode(heartbeat.service, locale)}</h3>
                      <span className="client-status-chip" data-tone={heartbeat.healthy ? "mint" : "coral"}>
                        {heartbeat.healthy ? t("En marche", "يعمل") : t("Arrêté ou en retard", "متوقف أو متأخر")}
                      </span>
                    </div>
                    <dl className="ws-lines">
                      <div>
                        <dt>{t("Dernier signe", "آخر إشارة")}</dt>
                        <dd>
                          <time dateTime={heartbeat.observed_at}>{formatter.format(new Date(heartbeat.observed_at))}</time>
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          <Link href={`/${locale}/administration/configuration`} className="admin-soft-cta justify-self-start">
            {t("Ouvrir la configuration", "فتح الإعداد")}
          </Link>
        </div>
      </WorkspaceDisclosure>
    </>
  );
}

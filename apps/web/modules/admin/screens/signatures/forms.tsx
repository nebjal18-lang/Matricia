"use client";
import { useActionState,useId } from "react";
import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { FilePlus2,FileSignature,FlaskConical,History,Hourglass } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { formatDateTimeCasablanca,shortReference } from "@/modules/shared/lib/format/display";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Governance,PolicyState } from "./model";
import { PagedList,PagedTable } from "@/modules/shared/ui/paged-rows";
import { submitSignaturePolicyAction } from "./actions";
function levelLabel(level: string, locale: "fr" | "ar") {
  if (level === "SIMPLE") return locale === "ar" ? "بسيط" : "Simple";
  if (level === "ADVANCED") return locale === "ar" ? "متقدم" : "Avancé";
  if (level === "QUALIFIED") return locale === "ar" ? "مؤهل" : "Qualifié";
  return localizeStatus(level, locale);
}
function kindLabel(kind: string, locale: "fr" | "ar") {
  if (kind === "CONTRACT") return locale === "ar" ? "عقد تجاري" : "Contrat commercial";
  if (kind === "AMENDMENT") return locale === "ar" ? "ملحق عقد" : "Avenant";
  if (kind === "FRANCHISE_MANDATE") return locale === "ar" ? "تفويض امتياز" : "Mandat franchisé";
  return localizeStatus(kind, locale);
}
function Command({ locale, operation, submitLabel, children }: { locale: "fr" | "ar"; operation: string; submitLabel?: string; children: ReactNode }) {
  const [state, action, pending] = useActionState<PolicyState, FormData>(submitSignaturePolicyAction, { status: "idle" });
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={operation} />
      {children}
      <div className="ws-form__foot">
      <button type="submit" disabled={pending} className={operation === "reject" || operation === "disable" || operation === "cancel_local" ? "admin-soft-cta" : "admin-primary-cta"}>
        {pending ? (locale === "ar" ? "جارٍ التسجيل…" : "Enregistrement…") : (submitLabel ?? (locale === "ar" ? "تسجيل" : "Enregistrer"))}
      </button>
      <p role="status" aria-live="polite">
        {state.status === "success"
          ? locale === "ar"
            ? "تم التسجيل."
            : "C’est enregistré."
          : state.status === "error"
            ? locale === "ar"
              ? "لم يُسجل. تحققوا من الحقول المطلوبة ومن أن شخصاً آخر قدّم الطلب."
              : "Rien n’est enregistré. Vérifiez les champs, et que la demande vient d’une autre personne que vous."
            : null}
      </p>
      </div>
    </form>
  );
}
const statusTone = { PENDING: "peach", APPROVED: "mint", REJECTED: "coral", DISABLED: "sky", EXPIRED: "sky" } as const;
function statusLabel(status: Governance["proposals"][number]["status"], ar: boolean) {
  const labels = { PENDING: ["À décider", "بانتظار القرار"], APPROVED: ["En vigueur", "سارية"], REJECTED: ["Refusée", "مرفوضة"], DISABLED: ["Arrêtée", "متوقفة"], EXPIRED: ["Terminée", "منتهية"] } as const;
  return labels[status][ar ? 1 : 0];
}

/** Signature rules: what waits for a second person, what applies today, and the finished ones folded away. */
export function SignaturePolicyForms({
  locale,
  data,
  organizations,
  proposalKey,
  simulationKey,
  cancellationKeys,
}: {
  locale: "fr" | "ar";
  data: Governance;
  /** Companies that can issue a document, to choose by name. */
  organizations: ReadonlyArray<{ id: string; name: string }>;
  proposalKey: string;
  simulationKey: string;
  cancellationKeys: Record<string, string>;
}) {
  const ar = locale === "ar";
  const t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const names = new Map(organizations.map((item) => [item.id, item.name]));
  const issuerName = (id: string) => names.get(id) ?? t("Entreprise non listée", "مؤسسة غير مدرجة");
  const pending = data.proposals.filter((p) => p.status === "PENDING"), active = data.proposals.filter((p) => p.status === "APPROVED"), past = data.proposals.filter((p) => p.status !== "PENDING" && p.status !== "APPROVED");
  const testing = data.environment !== "PRODUCTION" && data.environment !== null;
  const card = (p: Governance["proposals"][number]) => (
    <li key={p.id}>
      <div className="ws-cards__head">
        <h3>{kindLabel(p.source_kind, locale)}</h3>
        <span className="client-status-chip" data-tone={statusTone[p.status]}>
          {statusLabel(p.status, ar)}
        </span>
      </div>
      <dl className="ws-lines">
        <div>
          <dt>{t("Entreprise", "المؤسسة")}</dt>
          <dd>{issuerName(p.issuer_organization_id)}</dd>
        </div>
        <div>
          <dt>{t("Service de signature", "خدمة التوقيع")}</dt>
          <dd>{signatureProviderLabel(p.provider_code, locale)}</dd>
        </div>
        <div>
          <dt>{t("Niveau", "المستوى")}</dt>
          <dd>{levelLabel(p.minimum_level, locale)}</dd>
        </div>
        <div>
          <dt>{t("Valable jusqu’au", "صالحة إلى غاية")}</dt>
          <dd>{formatDateTimeCasablanca(p.valid_until, locale)}</dd>
        </div>
        <div>
          <dt>{t("Accord juridique", "الموافقة القانونية")}</dt>
          <dd>{p.development_mock ? t("Essai, sans valeur juridique", "تجربة بلا قيمة قانونية") : p.legal_approval_reference}</dd>
        </div>
      </dl>
      <p>{p.reason}</p>
      {p.status === "PENDING" && data.can_write && p.may_decide ? (
        <>
          <Review locale={locale} operation="approve" proposal={p.id} hash={p.content_hash} />
          <details className="ws-more">
            <summary>{t("Refuser", "رفض")}</summary>
            <Review locale={locale} operation="reject" proposal={p.id} hash={p.content_hash} />
          </details>
        </>
      ) : p.status === "PENDING" ? (
        <p>{t("Une autre personne habilitée doit décider.", "يجب أن يقرر شخص آخر مخوّل.")}</p>
      ) : data.can_write ? (
        <details className="ws-more">
          <summary>{t("Arrêter cette règle", "إيقاف هذه القاعدة")}</summary>
          <Review locale={locale} operation="disable" proposal={p.id} hash={p.content_hash} />
        </details>
      ) : null}
    </li>
  );
  return (
    <div className="client-stack">
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "pending", label: t("À décider", "بانتظار القرار"), value: pending.length, tone: "peach", Icon: Hourglass },
          { id: "active", label: t("Règles en vigueur", "قواعد سارية"), value: active.length, tone: "mint", Icon: FileSignature },
          { id: "past", label: t("Règles terminées", "قواعد منتهية"), value: past.length, tone: "violet", Icon: History },
        ]}
      />
      {pending.length ? (
        <section className="client-card" aria-labelledby="signature-pending">
          <WorkspaceHeading id="signature-pending" Icon={Hourglass} tone="peach" title={t("À décider", "بانتظار القرار")} detail={t("Une personne propose, une autre approuve.", "شخص يقترح وآخر يوافق.")} />
          <ul className="ws-cards">{pending.map(card)}</ul>
        </section>
      ) : null}
      <section className="client-card" aria-labelledby="signature-active">
        <WorkspaceHeading id="signature-active" Icon={FileSignature} tone="mint" title={t("Règles en vigueur", "قواعد سارية")} detail={t("Elles disent comment chaque document doit être signé.", "تحدد كيفية توقيع كل وثيقة.")} />
        {active.length ? (
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Règles en vigueur", "قواعد سارية")} items={active.map(card)} />
        ) : (
          <WorkspaceEmpty
            Icon={FileSignature}
            title={t("Aucune règle en vigueur", "لا توجد قاعدة سارية")}
            detail={t("Sans règle, un contrat ne peut pas partir à la signature électronique. Proposez-en une ci-dessous : une autre personne devra l’approuver.", "دون قاعدة لا يمكن إرسال عقد للتوقيع الإلكتروني. اقترحوا قاعدة أدناه وسيوافق عليها شخص آخر.")}
          />
        )}
      </section>
      {data.can_write ? (
        <WorkspaceDisclosure Icon={FilePlus2} title={t("Proposer une règle", "اقتراح قاعدة")} detail={t("Pour un type de document et une entreprise.", "لنوع وثيقة ومؤسسة.")}>
          {data.providers.length === 0 ? (
            <p>
              {t("Branchez d’abord un service de signature.", "اربطوا أولاً خدمة توقيع.")} <Link href={`/${locale}/administration/configuration`}>{t("Ouvrir la configuration", "فتح الإعداد")}</Link>
            </p>
          ) : (
            <Command locale={locale} operation="propose" submitLabel={t("Envoyer la proposition", "إرسال الاقتراح")}>
              <input name="key" type="hidden" value={proposalKey} />
              <WorkspaceField id="signature-issuer" label={t("Entreprise qui émet le document", "المؤسسة المُصدرة")}>
                <select id="signature-issuer" name="issuer" required defaultValue="">
                  <option value="">{t("Choisir une entreprise", "اختيار مؤسسة")}</option>
                  {organizations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </WorkspaceField>
              <WorkspaceField id="signature-kind" label={t("Document", "الوثيقة")}>
                <select id="signature-kind" name="kind" required defaultValue="">
                  <option value="">{t("Choisir un document", "اختيار وثيقة")}</option>
                  <option value="CONTRACT">{kindLabel("CONTRACT", locale)}</option>
                  <option value="AMENDMENT">{kindLabel("AMENDMENT", locale)}</option>
                  <option value="FRANCHISE_MANDATE">{kindLabel("FRANCHISE_MANDATE", locale)}</option>
                </select>
              </WorkspaceField>
              <WorkspaceField id="signature-provider" label={t("Service de signature", "خدمة التوقيع")}>
                <select id="signature-provider" name="provider" required defaultValue="">
                  <option value="">{t("Choisir un service", "اختيار خدمة")}</option>
                  {data.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {signatureProviderLabel(p.code, locale)} · {p.supported_levels.map((l) => levelLabel(l, locale)).join(", ")}
                    </option>
                  ))}
                </select>
              </WorkspaceField>
              <WorkspaceField id="signature-level" label={t("Niveau demandé", "المستوى المطلوب")}>
                <select id="signature-level" name="level" defaultValue="SIMPLE">
                  {["SIMPLE", "ADVANCED", "QUALIFIED"].map((l) => (
                    <option key={l} value={l}>
                      {levelLabel(l, locale)}
                    </option>
                  ))}
                </select>
              </WorkspaceField>
              <WorkspaceField id="signature-legal" label={t("Référence de l’accord juridique", "مرجع الموافقة القانونية")} hint={t("En majuscules, 8 caractères ou plus. Exemple : AVIS-2027-01", "بأحرف لاتينية كبيرة، 8 رموز أو أكثر. مثال: AVIS-2027-01")}>
                <input id="signature-legal" name="legal" required minLength={8} maxLength={200} pattern="[A-Z][A-Z0-9_.:\/\-]{7,199}" dir="ltr" autoComplete="off" aria-describedby="signature-legal-hint" />
              </WorkspaceField>
              <WorkspaceField id="signature-adapter" label={t("Référence du test du service", "مرجع اختبار الخدمة")} hint={t("Même format. Exemple : TEST-2027-01", "نفس الصيغة. مثال: TEST-2027-01")}>
                <input id="signature-adapter" name="adapter" required minLength={8} maxLength={200} pattern="[A-Z][A-Z0-9_.:\/\-]{7,199}" dir="ltr" autoComplete="off" aria-describedby="signature-adapter-hint" />
              </WorkspaceField>
              <WorkspaceField id="signature-hours" label={t("Durée, en heures", "المدة بالساعات")} hint={t("Un an = 8760. Un essai : 24 au plus.", "سنة = 8760. تجربة: 24 كحد أقصى.")}>
                <input id="signature-hours" name="hours" type="number" min={1} max={8760} required aria-describedby="signature-hours-hint" />
              </WorkspaceField>
              <label className="ws-check">
                <input type="checkbox" name="certificate" /> {t("Certificat vérifié obligatoire", "شهادة موثقة إلزامية")}
              </label>
              <label className="ws-check">
                <input type="checkbox" name="timestamp" /> {t("Date certifiée obligatoire", "تاريخ موثّق إلزامي")}
              </label>
              <Reason ar={ar} />
            </Command>
          )}
        </WorkspaceDisclosure>
      ) : null}
      {past.length ? (
        <WorkspaceDisclosure Icon={History} tone="mint" title={t("Règles terminées", "قواعد منتهية")} detail={t(`${past.length} règle(s) refusée(s), arrêtée(s) ou expirée(s).`, `عدد القواعد المرفوضة أو المتوقفة أو المنتهية: ${past.length}.`)}>
          <PagedTable
            locale={locale}
            label={t("Règles terminées", "قواعد منتهية")}
            head={
              <thead>
                <tr>
                  <th>{t("Document", "الوثيقة")}</th>
                  <th>{t("Entreprise", "المؤسسة")}</th>
                  <th>{t("Service", "الخدمة")}</th>
                  <th>{t("Fin", "النهاية")}</th>
                  <th>{t("État", "الحالة")}</th>
                </tr>
              </thead>
            }
            rows={past.map((p) => (
              <tr key={p.id}>
                <td>{kindLabel(p.source_kind, locale)}</td>
                <td>{issuerName(p.issuer_organization_id)}</td>
                <td>{signatureProviderLabel(p.provider_code, locale)}</td>
                <td>{formatDateTimeCasablanca(p.valid_until, locale)}</td>
                <td>
                  <span className="client-status-chip" data-tone={statusTone[p.status]}>
                    {statusLabel(p.status, ar)}
                  </span>
                </td>
              </tr>
            ))}
          />
        </WorkspaceDisclosure>
      ) : null}
      {testing ? (
        <WorkspaceDisclosure Icon={FlaskConical} tone="peach" title={t("Signatures d’essai", "توقيعات تجريبية")} detail={t("Pour tester sans engager personne. Absent de la version en ligne.", "للتجربة دون إلزام أحد. غير موجود في النسخة المباشرة.")}>
          <div className="client-stack">
            {data.local_envelopes.length === 0 ? <p>{t("Aucun essai en cours.", "لا توجد تجربة جارية.")}</p> : null}
            <PagedList
              className="ws-cards"
              pageSize={4}
              locale={locale}
              label={t("Essais en cours", "تجارب جارية")}
              items={data.local_envelopes.map((envelope) => (
                <li key={envelope.id}>
                  <div className="ws-cards__head">
                    <h3>
                      {envelope.amendment_id ? kindLabel("AMENDMENT", locale) : kindLabel("CONTRACT", locale)} <bdi>{shortReference(envelope.contract_id)}</bdi>
                    </h3>
                    <span className="client-status-chip" data-tone="sky">
                      {localizeStatus(envelope.status, locale)}
                    </span>
                  </div>
                  {data.can_write && envelope.may_cancel ? (
                    <details className="ws-more">
                      <summary>{t("Arrêter cet essai", "إيقاف هذه التجربة")}</summary>
                      <Command locale={locale} operation="cancel_local" submitLabel={t("Arrêter l’essai", "إيقاف التجربة")}>
                        <input type="hidden" name="envelope" value={envelope.id} />
                        <input type="hidden" name="version" value={envelope.row_version} />
                        <input type="hidden" name="key" value={cancellationKeys[envelope.id]} />
                        <Trial ar={ar} />
                        <Reason ar={ar} />
                      </Command>
                    </details>
                  ) : (
                    <p>{t("Déjà envoyé : il ne s’arrête plus ici.", "أُرسلت: لا يمكن إيقافها من هنا.")}</p>
                  )}
                </li>
              ))}
            />
            {data.can_write ? (
              <section className="ws-panel">
                <h3>{t("Faire avancer un essai", "تقديم تجربة")}</h3>
                <Command locale={locale} operation="simulate" submitLabel={t("Lancer l’étape", "تشغيل الخطوة")}>
                  <input name="key" type="hidden" value={simulationKey} />
                  <WorkspaceField id="signature-step" label={t("Étape", "الخطوة")}>
                    <select id="signature-step" name="step">
                      <option value="SENT">{t("Envoyer aux signataires", "الإرسال إلى الموقعين")}</option>
                      <option value="SIGNER_SIGNED">{t("Faire signer une personne", "توقيع شخص")}</option>
                    </select>
                  </WorkspaceField>
                  <WorkspaceField id="signature-envelope" label={t("Dossier de signature", "ملف التوقيع")} hint={t("Référence complète du dossier.", "المرجع الكامل للملف.")}>
                    <input id="signature-envelope" name="envelope" required dir="ltr" autoComplete="off" aria-describedby="signature-envelope-hint" />
                  </WorkspaceField>
                  <WorkspaceField id="signature-signer" label={t("Signataire", "الموقّع")} hint={t("Seulement pour faire signer une personne.", "فقط لتوقيع شخص.")}>
                    <input id="signature-signer" name="signer" dir="ltr" autoComplete="off" aria-describedby="signature-signer-hint" />
                  </WorkspaceField>
                  <Trial ar={ar} />
                </Command>
              </section>
            ) : null}
          </div>
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}
function Trial({ ar }: { ar: boolean }) {
  return (
    <label className="ws-check">
      <input type="checkbox" name="confirmation" value="NON_CONTRACTUAL_DEMO" required /> {ar ? "أؤكد أن هذا التوقيع تجريبي وبلا قيمة قانونية" : "C’est un essai, sans valeur juridique"}
    </label>
  );
}
function Reason({ ar }: { ar: boolean }) {
  const id = useId();
  return (
    <WorkspaceField id={id} wide label={ar ? "السبب" : "Motif"} hint={ar ? "20 حرفاً على الأقل." : "20 caractères au moins."}>
      <textarea id={id} name="reason" rows={2} minLength={20} maxLength={1000} required aria-describedby={`${id}-hint`} />
    </WorkspaceField>
  );
}
function Review({ locale, operation, proposal, hash }: { locale: "fr" | "ar"; operation: "approve" | "reject" | "disable"; proposal: string; hash: string }) {
  const ar = locale === "ar";
  const label = operation === "approve" ? (ar ? "الموافقة" : "Approuver") : operation === "reject" ? (ar ? "رفض" : "Refuser") : ar ? "إيقاف القاعدة" : "Arrêter la règle";
  return (
    <Command locale={locale} operation={operation} submitLabel={label}>
      <input type="hidden" name="proposal" value={proposal} />
      <input type="hidden" name="hash" value={hash} />
      <Reason ar={ar} />
    </Command>
  );
}

/** Provider configurations are named for people; unknown codes stay readable. */
function signatureProviderLabel(code: string, locale: string) {
  const ar = locale === "ar";
  if (code === "MATRICIA_DEV_MOCK") return ar ? "محاكاة محلية (تطوير)" : "Simulation locale (développement)";
  if (code.toUpperCase().startsWith("YOUSIGN")) return "Yousign";
  return code
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./u, (c) => c.toUpperCase());
}

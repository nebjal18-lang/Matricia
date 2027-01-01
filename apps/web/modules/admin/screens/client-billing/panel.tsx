"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { useActionState,useEffect } from "react";
import { FileCheck2,FileText,Hourglass,Landmark,PencilLine,ReceiptText,ScrollText,Undo2 } from "lucide-react";
import { presentDateOnly,presentDateTime,presentOrgName } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatBasisPointsExact } from "@/modules/provider/data/quotes/model";
import { formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { manageClientBilling,type ClientBillingState } from "./actions";
import type { ClientBillingConsole } from "./model";

type Policy = ClientBillingConsole["policies"][number];
type Source = ClientBillingConsole["sources"][number];
type Field = { name: string; label: string; hint?: string; type?: string; numeric?: boolean; pattern?: string; from?: (policy: Policy) => unknown; arabic?: boolean };

export function ClientBillingPanel({ locale, data, actorId, keys }: { locale: Locale; data: ClientBillingConsole; actorId: string; keys: Record<string, string> }) {
  const [state, action, pending] = useActionState(manageClientBilling, { status: "idle" } as ClientBillingState);
  const router = useRouter(), ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => { if (state.status === "success") router.refresh(); }, [state.status, router]);
  const hidden = (intent: string, key: string) => <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="intent" value={intent} /><input type="hidden" name="idempotencyKey" value={key} /></>;
  const failure: Record<string, string> = {
    BILLING_POLICY_REQUIRED: t("Aucune règle de facturation approuvée ne couvre cette devise à cette date. La facture n’a pas été émise.", "لا توجد قاعدة فوترة معتمدة تغطي هذه العملة في هذا التاريخ. لم تصدر الفاتورة."),
    CLIENT_BILLING_IDENTITY_REQUIRED: t("L’identité de facturation du client n’était pas vérifiée au moment du paiement.", "لم تكن هوية فوترة العميل موثقة وقت الدفع."),
    SIMULATED_PAYMENT_NOT_INVOICEABLE: t("Un paiement de test ne peut pas être facturé.", "لا يمكن إصدار فاتورة لدفع تجريبي."),
    FOUR_EYES_REQUIRED: t("Une autre personne habilitée doit approuver cette règle.", "يجب أن يعتمد القاعدة شخص آخر مؤهل."),
    FORBIDDEN: t("Votre rôle ne permet pas cette action, ou la double vérification n’est pas active.", "دوركم لا يسمح بهذا الإجراء أو التحقق بخطوتين غير مفعل."),
    VALIDATION: t("Vérifiez les champs du formulaire.", "تحققوا من خانات النموذج."),
  };

  const approved = data.policies.filter((policy) => policy.approval?.decision === "APPROVED"), waiting = data.policies.filter((policy) => !policy.approval);
  const toBill = data.sources.filter((source) => !source.invoice_id), billed = data.sources.length - toBill.length;
  const creditsDue = data.sources.flatMap((source) => source.adjustments).filter((adjustment) => !adjustment.credit_note_id).length;
  const partial = data.page > 1 || data.has_next, scope = partial ? t("sur cette page", "في هذه الصفحة") : undefined;

  const sourceCard = (source: Source) => (
    <li key={source.payment_event_id}>
      <div className="ws-cards__head"><h3>{presentOrgName(source.organization_name, locale)}</h3><span className="client-status-chip" data-tone={source.invoice_id ? "mint" : "peach"}>{source.invoice_id ? t("Facturé", "تمت الفوترة") : t("À facturer", "في انتظار الفوترة")}</span></div>
      <p className="ws-cards__price">{formatMinorAmount(source.amount_minor, source.currency, locale)} <small>{t("TTC", "شامل للضريبة")}</small></p>
      <dl className="ws-lines">
        <div><dt>{t("Payé le", "دُفع في")}</dt><dd>{presentDateTime(source.paid_at, locale)}</dd></div>
        <div><dt>{t("Référence du paiement", "مرجع الدفع")}</dt><dd><bdi>{source.payment_reference}</bdi></dd></div>
      </dl>
      {source.invoice_id
        ? <a className="admin-soft-cta" href={`/api/client/billing/documents/${source.invoice_id}?locale=${locale}`}><FileText aria-hidden className="size-4" />{t("Ouvrir la facture", "فتح الفاتورة")}</a>
        : <form action={action}>{hidden("issue", keys[`source:${source.payment_event_id}`]!)}<input type="hidden" name="paymentEventId" value={source.payment_event_id} /><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Émettre la facture", "إصدار الفاتورة")}</button></form>}
      {source.adjustments.map((adjustment) => (
        <div key={adjustment.id} className="grid gap-2 border-t border-slate-200 pt-3">
          <p>{localizeStatus(adjustment.event_type, locale)} · {formatMinorAmount(adjustment.amount_minor, adjustment.currency, locale)} · {presentDateTime(adjustment.occurred_at, locale)}</p>
          {adjustment.credit_note_id
            ? <a className="admin-soft-cta" href={`/api/client/billing/documents/${adjustment.credit_note_id}?locale=${locale}`}><Undo2 aria-hidden className="size-4" />{t("Ouvrir l’avoir", "فتح الإشعار الدائن")}</a>
            : <form action={action}>{hidden("issue", keys[`adjustment:${adjustment.id}`]!)}<input type="hidden" name="paymentEventId" value={source.payment_event_id} /><input type="hidden" name="adjustmentId" value={adjustment.id} /><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Émettre l’avoir", "إصدار الإشعار الدائن")}</button></form>}
        </div>
      ))}
    </li>
  );

  const policyCard = (policy: Policy) => (
    <li key={policy.id}>
      <div className="ws-cards__head"><h3>{ar ? policy.service_label_ar : policy.service_label_fr}</h3><span className="client-status-chip" data-tone={policy.approval?.decision === "APPROVED" ? "mint" : policy.approval ? "coral" : "peach"}>{policy.approval ? localizeStatus(policy.approval.decision, locale) : t("À approuver", "في انتظار الاعتماد")}</span></div>
      <p className="ws-cards__price">{formatBasisPointsExact(policy.tax_rate_bps)} % <small>{ar ? policy.tax_label_ar : policy.tax_label_fr}</small></p>
      <dl className="ws-lines">
        <div><dt>{t("À partir du", "ابتداءً من")}</dt><dd>{presentDateOnly(policy.valid_from, locale)}</dd></div>
        <div><dt>{t("Devise", "العملة")}</dt><dd>{policy.currency}</dd></div>
        <div><dt>{t("Entreprise qui facture", "المؤسسة المصدرة")}</dt><dd>{String(policy.issuer_snapshot.legal_name ?? "—")}</dd></div>
        <div><dt>ICE</dt><dd><bdi>{String(policy.issuer_snapshot.ice ?? "—")}</bdi></dd></div>
        <div><dt>{t("Numéros de facture", "أرقام الفواتير")}</dt><dd><bdi>{policy.invoice_prefix}-{policy.invoice_start_number}…</bdi></dd></div>
        <div><dt>{t("Numéros d’avoir", "أرقام الإشعارات")}</dt><dd><bdi>{policy.credit_prefix}-{policy.credit_start_number}…</bdi></dd></div>
        <div><dt>{t("Référence", "المرجع")}</dt><dd><bdi>{policy.approval_reference}</bdi></dd></div>
      </dl>
      {policy.approval ? <p>{policy.approval.reason} · {presentDateTime(policy.approval.decided_at, locale)}</p>
        : policy.created_by === actorId ? <p className="client-access-note">{t("Vous avez préparé cette règle : une autre personne doit l’approuver.", "أنتم من أعد هذه القاعدة: يجب أن يعتمدها شخص آخر.")}</p>
        : (
          <form action={action} className="ws-form">
            {hidden("approve", keys[`policy:${policy.id}`]!)}<input type="hidden" name="policyId" value={policy.id} />
            <WorkspaceField wide id={`billing-${policy.id}`} label={t("Motif de votre décision", "سبب قراركم")} hint={t("10 caractères au moins.", "10 أحرف على الأقل.")}><textarea id={`billing-${policy.id}`} name="reason" required minLength={10} maxLength={2000} rows={2} aria-describedby={`billing-${policy.id}-hint`} /></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" name="approve" value="true" className="admin-primary-cta" disabled={pending}>{t("Approuver", "اعتماد")}</button><button type="submit" name="approve" value="false" className="admin-soft-cta" disabled={pending}>{t("Refuser", "رفض")}</button></div>
          </form>
        )}
    </li>
  );

  const last = [...data.policies].sort((a, b) => b.version - a.version)[0];
  const issuer = (key: string) => (policy: Policy) => policy.issuer_snapshot[key];
  const groups: { title: string; fields: Field[] }[] = [
    { title: t("Taxe", "الضريبة"), fields: [
      { name: "taxRate", label: t("Taux (%)", "النسبة (%)"), hint: t("À confirmer avec votre comptable. Exemple : 20.", "يؤكدها محاسبكم. مثال: 20."), numeric: true },
      { name: "taxLabelFr", label: t("Nom de la taxe en français", "اسم الضريبة بالفرنسية"), from: (policy) => policy.tax_label_fr },
      { name: "taxLabelAr", label: t("Nom de la taxe en arabe", "اسم الضريبة بالعربية"), from: (policy) => policy.tax_label_ar, arabic: true },
      { name: "jurisdiction", label: t("Pays (deux lettres)", "البلد (حرفان)"), hint: t("Exemple : MA.", "مثال: MA."), from: (policy) => policy.jurisdiction },
      { name: "currency", label: t("Devise (trois lettres)", "العملة (ثلاثة أحرف)"), hint: t("Exemple : MAD.", "مثال: MAD."), pattern: "[A-Z]{3}", from: (policy) => policy.currency },
    ] },
    { title: t("Entreprise qui facture", "المؤسسة المصدرة"), fields: [
      { name: "issuerName", label: t("Raison sociale", "الاسم القانوني"), from: issuer("legal_name") }, { name: "issuerLegalForm", label: t("Forme juridique", "الشكل القانوني"), from: issuer("legal_form") },
      { name: "issuerAddress", label: t("Adresse", "العنوان"), from: issuer("address") }, { name: "issuerEmail", label: t("E-mail", "البريد الإلكتروني"), type: "email", from: issuer("contact_email") },
      { name: "issuerIce", label: "ICE", hint: t("15 chiffres.", "15 رقماً."), numeric: true, pattern: "[0-9]{15}", from: issuer("ice") }, { name: "issuerIf", label: "IF", numeric: true, pattern: "[0-9]{6,20}", from: issuer("if_number") }, { name: "issuerRc", label: "RC", from: issuer("rc_number") },
    ] },
    { title: t("Numéros et libellés", "الأرقام والتسميات"), fields: [
      { name: "seriesKey", label: t("Nom de la série", "اسم السلسلة"), hint: t("Majuscules, sans espace. Exemple : SERVICES.", "بحروف كبيرة دون مسافة. مثال: SERVICES."), pattern: "[A-Z][A-Z0-9_]{2,63}", from: (policy) => policy.series_key },
      { name: "invoicePrefix", label: t("Début du numéro de facture", "بداية رقم الفاتورة"), hint: t("Exemple : FAC.", "مثال: FAC."), pattern: "[A-Z0-9]{2,12}", from: (policy) => policy.invoice_prefix }, { name: "invoiceStart", label: t("Prochaine facture n°", "رقم الفاتورة التالية"), numeric: true, pattern: "[1-9][0-9]{0,17}" },
      { name: "creditPrefix", label: t("Début du numéro d’avoir", "بداية رقم الإشعار الدائن"), hint: t("Différent des factures. Exemple : AVO.", "يختلف عن الفواتير. مثال: AVO."), pattern: "[A-Z0-9]{2,12}", from: (policy) => policy.credit_prefix }, { name: "creditStart", label: t("Prochain avoir n°", "رقم الإشعار التالي"), numeric: true, pattern: "[1-9][0-9]{0,17}" },
      { name: "serviceLabelFr", label: t("Nom du service facturé, en français", "اسم الخدمة المفوترة بالفرنسية"), from: (policy) => policy.service_label_fr }, { name: "serviceLabelAr", label: t("Nom du service facturé, en arabe", "اسم الخدمة المفوترة بالعربية"), from: (policy) => policy.service_label_ar, arabic: true },
      { name: "validFrom", label: t("À partir du", "ابتداءً من"), type: "date" }, { name: "approvalReference", label: t("Avis du comptable ou du juriste", "رأي المحاسب أو القانوني"), hint: t("Référence du document, 8 caractères au moins.", "مرجع الوثيقة، 8 أحرف على الأقل.") },
    ] },
  ];

  return (
    <>
      <WorkspaceFigures title={t("Chiffres clés", "الأرقام الأساسية")} items={[
        { id: "to-bill", label: t("Paiements à facturer", "مدفوعات تنتظر الفوترة"), value: toBill.length, note: scope, tone: "peach", Icon: Hourglass },
        { id: "billed", label: t("Factures émises", "فواتير صادرة"), value: billed, note: scope, tone: "mint", Icon: FileCheck2 },
        { id: "credits", label: t("Avoirs à émettre", "إشعارات دائنة للإصدار"), value: creditsDue, note: scope, tone: "coral", Icon: Undo2 },
        { id: "rules", label: t("Règles à approuver", "قواعد تنتظر الاعتماد"), value: waiting.length, tone: "violet", Icon: ScrollText },
      ]} />
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"} className="client-card">
          {state.status === "error" ? failure[state.reason ?? ""] ?? t("L’opération n’a pas abouti. Réessayez.", "لم تكتمل العملية. أعيدوا المحاولة.") : t("Enregistré.", "تم الحفظ.")}{" "}
          {state.documentId ? <a className="client-text-link" href={`/api/client/billing/documents/${state.documentId}?locale=${locale}`}>{t("Télécharger le document", "تنزيل المستند")}</a> : null}
        </p>
      )}
      {data.sources.length ? (
        <section className="client-card" aria-labelledby="billing-sources">
          <WorkspaceHeading id="billing-sources" Icon={ReceiptText} title={t("Paiements reçus des clients", "مدفوعات العملاء")} detail={t("Chaque paiement confirmé donne une facture. Un remboursement donne un avoir.", "كل دفع مؤكد يقابله فاتورة. وكل استرجاع يقابله إشعار دائن.")} />
          <PagedList className="ws-cards" pageSize={9} locale={locale} label={t("Paiements reçus", "المدفوعات المستلمة")} items={[...toBill, ...data.sources.filter((source) => source.invoice_id)].map(sourceCard)} />
        </section>
      ) : approved.length
        ? <WorkspaceEmpty Icon={ReceiptText} title={t("Aucun paiement à facturer", "لا يوجد دفع ينتظر الفوترة")} detail={t("Les paiements confirmés des clients apparaissent ici, prêts à être facturés.", "تظهر هنا مدفوعات العملاء المؤكدة جاهزة للفوترة.")} />
        : <WorkspaceEmpty Icon={Landmark} title={t("Aucune facture ne peut encore être émise", "لا يمكن إصدار أي فاتورة بعد")} detail={t("Il faut d’abord une règle de facturation approuvée : la taxe, l’entreprise qui facture et les numéros. Une personne la prépare, une autre l’approuve.", "يلزم أولاً اعتماد قاعدة فوترة: الضريبة والمؤسسة المصدرة والأرقام. يعدها شخص ويعتمدها آخر.")}><a className="admin-primary-cta" href={waiting.length ? "#billing-policies" : "#nouvelle-regle"}>{waiting.length ? t("Voir la règle à approuver", "عرض القاعدة المنتظرة") : t("Préparer la règle", "إعداد القاعدة")}</a></WorkspaceEmpty>}
      {data.policies.length ? (
        <section className="client-card" aria-labelledby="billing-policies">
          <WorkspaceHeading id="billing-policies" Icon={ScrollText} tone="mint" title={t("Règles de facturation", "قواعد الفوترة")} detail={t("Une facture garde pour toujours la règle en vigueur le jour de son émission.", "تحتفظ الفاتورة دائماً بالقاعدة السارية يوم إصدارها.")} />
          <PagedList className="ws-cards" pageSize={6} locale={locale} label={t("Règles de facturation", "قواعد الفوترة")} items={[...waiting, ...data.policies.filter((policy) => policy.approval)].map(policyCard)} />
        </section>
      ) : null}
      <WorkspaceDisclosure id="nouvelle-regle" Icon={PencilLine} title={t("Préparer une règle de facturation", "إعداد قاعدة فوترة")} detail={last ? t("Les champs reprennent la dernière règle. Vérifiez le taux, les numéros et la date.", "تستعيد الخانات آخر قاعدة. تحققوا من النسبة والأرقام والتاريخ.") : t("La taxe, l’entreprise qui facture et les numéros de vos factures.", "الضريبة والمؤسسة المصدرة وأرقام فواتيركم.")} open={data.policies.length === 0}>
        <form action={action} className="grid gap-6">
          {hidden("create", keys.create!)}<input type="hidden" name="version" value={(last?.version ?? 0) + 1} />
          {groups.map((group) => (
            <fieldset key={group.title} className="ws-form">
              <legend className="mb-2 font-semibold">{group.title}</legend>
              {group.fields.map((item) => (
                <WorkspaceField key={item.name} id={`billing-${item.name}`} label={item.label} hint={item.hint}>
                  <input id={`billing-${item.name}`} name={item.name} required type={item.type ?? "text"} inputMode={item.numeric ? "decimal" : undefined} pattern={item.pattern} lang={item.arabic ? "ar" : undefined} dir={item.arabic ? "rtl" : undefined} defaultValue={last && item.from ? String(item.from(last) ?? "") : undefined} aria-describedby={item.hint ? `billing-${item.name}-hint` : undefined} />
                </WorkspaceField>
              ))}
            </fieldset>
          ))}
          <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Envoyer à l’approbation", "إرسال للاعتماد")}</button></div>
        </form>
      </WorkspaceDisclosure>
      {partial ? (
        <nav className="workspace-pager" aria-label={t("Pages des paiements", "صفحات المدفوعات")}>
          {data.page > 1 ? <Link className="client-soft-link" rel="prev" href={`/${locale}/administration/facturation-clients?page=${data.page - 1}`}>{t("Précédent", "السابق")}</Link> : null}
          <p>{t("Page", "صفحة")} <bdi>{data.page}</bdi></p>
          {data.has_next ? <Link className="client-soft-link" rel="next" href={`/${locale}/administration/facturation-clients?page=${data.page + 1}`}>{t("Suivant", "التالي")}</Link> : null}
        </nav>
      ) : null}
    </>
  );
}

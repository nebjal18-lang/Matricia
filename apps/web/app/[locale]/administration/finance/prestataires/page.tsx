import Link from "@/modules/shared/ui/intent-link";
import { commissionAccountId,commissionAccountLabel } from "@/modules/shared/lib/finance/commission-accounts";
import { notFound } from "next/navigation";
import { Banknote,Building2,CheckCircle2,FolderOpen,ReceiptText,Settings2,Shuffle } from "lucide-react";
import { z } from "zod";
import { providerBalances } from "@/modules/admin/data/finance-approvals/provider-balances";
import { sumMoneyByCurrency } from "@/modules/admin/data/providers/model";
import { loadAdminProviderMoney } from "@/modules/admin/data/providers/repository";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import { AdminStep11Gate } from "@/modules/admin/ui/admin-step11-gate";
import { adminReadFailure,sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { loadBillingWorkspace } from "@/modules/provider/data/billing/workspace";
import { FinanceAllocationForm } from "@/modules/provider/screens/facturation/finance-allocation-form";
import { FinanceDecisionForm } from "@/modules/provider/screens/facturation/workflow-form";
import { ProviderBillingWorkspace } from "@/modules/provider/screens/facturation/workspace-panel";
import { casablancaDayKey,formatCivilDay,formatMinorAmount } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const uuid = z.string().uuid();
const contextSchema = z.object({
  organizations: z.array(z.object({ id: uuid, name: z.string() })),
  accounts: z.array(z.object({ id: uuid, code: z.string(), currency: z.string(), type: z.string() })),
  policies: z.array(z.object({ id: uuid, currency: z.string(), due_days: z.number(), dispute_days: z.number(), reference: z.string(), created_by: uuid, decision: z.boolean().nullable() })),
  payments: z.array(z.object({ id: uuid, reference: z.string(), currency: z.string(), amount_minor: z.string() })),
  invoices: z.array(z.object({ id: uuid, number: z.string(), currency: z.string(), outstanding_minor: z.string(), payment_status: z.string() })),
});

export default async function ProviderFinanceAdminPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; fixtures?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr), base = `/${locale}/administration/finance/prestataires`;
  const chosen = uuid.safeParse(query.organizationId), organizationId = chosen.success ? chosen.data : null;
  const context = await sensitivePageContext({
    locale, active: "finance", path: organizationId ? `finance/prestataires?organizationId=${organizationId}` : "finance/prestataires", roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"],
    title: t("Paiements des sous-traitants", "مدفوعات المقاولين من الباطن"),
    lead: t("Ce que chaque sous-traitant doit encore à la plateforme, et les paiements à rattacher à une facture.", "ما بقي على كل مقاول من الباطن للمنصة، والمدفوعات التي يجب ربطها بفاتورة."),
  });
  if (context.status === "blocked") return context.view;
  const [answer, testAccounts, supervision, workspace] = await Promise.all([
    context.access.client.rpc("get_provider_finance_admin_context_v1", { p_org: organizationId }),
    loadTestAccounts(), organizationId ? null : loadAdminProviderMoney(), organizationId ? loadBillingWorkspace(organizationId) : null,
  ]);
  const parsed = contextSchema.safeParse(answer.data);
  if (answer.error || !parsed.success) return context.wrap(<div className="client-page"><WorkspaceFailure locale={locale} reason={adminReadFailure(answer.error)} returnPath={context.selfPath} /></div>);
  const data = parsed.data;
  const organizations = selectAdminOrganizations(data.organizations, { id: (row) => row.id, testAccounts, selectedId: organizationId, includeFixtures: query.fixtures === "1" }).visible;
  const picker = (
    <form method="get" action={base} className="ws-form">
      <WorkspaceField wide id="provider-finance-choice" label={t("Sous-traitant", "المقاول من الباطن")}>
        <select id="provider-finance-choice" name="organizationId" required defaultValue={organizationId ?? ""}>
          <option value="" disabled>{t("Choisir", "اختاروا")}</option>
          {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </WorkspaceField>
      <div className="ws-form__foot"><button type="submit" className="admin-primary-cta">{t("Ouvrir ses comptes", "فتح حساباته")}</button></div>
    </form>
  );

  if (!organizationId) {
    const money = supervision?.status === "success" ? supervision.dashboard : null;
    const real = new Set(organizations.map((item) => item.id));
    const invoices = (money?.invoices ?? []).filter((item) => real.has(item.providerOrganizationId)), payments = (money?.payments ?? []).filter((item) => real.has(item.providerOrganizationId));
    const balances = providerBalances(invoices, payments), today = casablancaDayKey(new Date());
    const late = balances.filter((item) => item.oldestDueOn && item.oldestDueOn < today && item.outstandingMinor !== "0").length;
    return context.wrap(
      <div className="client-page">
        {money ? (
          <WorkspaceFigures title={t("Chiffres clés", "الأرقام الأساسية")} items={[
            ...sumMoneyByCurrency(invoices, payments).flatMap((total) => [
              { id: `due-${total.currency}`, label: t("Reste à payer", "الباقي للدفع"), value: formatMinorAmount(total.outstandingMinor, total.currency, locale), tone: "peach" as const, Icon: ReceiptText },
              { id: `free-${total.currency}`, label: t("Paiements à rattacher", "مدفوعات للربط"), value: formatMinorAmount(total.unallocatedMinor, total.currency, locale), tone: "violet" as const, Icon: Shuffle },
            ]),
            { id: "late", label: t("Sous-traitants en retard", "مقاولون متأخرون"), value: late, tone: late ? "coral" : "mint", Icon: Building2 },
          ]} />
        ) : null}
        {balances.length ? (
          <section className="client-card" aria-labelledby="provider-balances">
            <WorkspaceHeading id="provider-balances" Icon={Banknote} title={t("Comptes à suivre", "حسابات للمتابعة")} detail={t("Les plus gros montants d’abord.", "المبالغ الأكبر أولاً.")} />
            <PagedList className="ws-cards" pageSize={9} locale={locale} label={t("Comptes à suivre", "حسابات للمتابعة")} items={balances.map((item) => {
              const overdue = item.oldestDueOn !== null && item.oldestDueOn < today;
              return (
                <li key={`${item.organizationId}-${item.currency}`}>
                  <div className="ws-cards__head"><h3>{item.name}</h3><span className="client-status-chip" data-tone={overdue ? "coral" : "sky"}>{overdue ? t("En retard", "متأخر") : t("Dans les délais", "ضمن الأجل")}</span></div>
                  <p className="ws-cards__price">{formatMinorAmount(item.outstandingMinor, item.currency, locale)} <small>{t("à payer", "للدفع")}</small></p>
                  <dl className="ws-lines">
                    <div><dt>{t("Factures ouvertes", "فواتير مفتوحة")}</dt><dd>{item.openInvoices}</dd></div>
                    <div><dt>{t("Première échéance", "أول أجل")}</dt><dd>{item.oldestDueOn ? formatCivilDay(item.oldestDueOn, locale) : "—"}</dd></div>
                    <div><dt>{t("Paiements à rattacher", "مدفوعات للربط")}</dt><dd>{formatMinorAmount(item.unallocatedMinor, item.currency, locale)}</dd></div>
                  </dl>
                  <Link className="admin-soft-cta" href={`${base}?organizationId=${item.organizationId}`}>{t("Ouvrir ses comptes", "فتح حساباته")}</Link>
                </li>
              );
            })} />
          </section>
        ) : <WorkspaceEmpty Icon={CheckCircle2} title={money ? t("Aucun montant en attente", "لا يوجد مبلغ معلق") : t("Les montants dus ne se sont pas chargés", "لم يتم تحميل المبالغ المستحقة")} detail={t("Vous pouvez ouvrir les comptes d’un sous-traitant ci-dessous.", "يمكنكم فتح حسابات مقاول من الباطن أدناه.")} />}
        <section className="client-card" aria-labelledby="provider-choice">
          <WorkspaceHeading id="provider-choice" Icon={FolderOpen} tone="mint" title={t("Ouvrir les comptes d’un sous-traitant", "فتح حسابات مقاول من الباطن")} detail={t("Factures, paiements, contestations et règles de paiement.", "الفواتير والمدفوعات والاعتراضات وقواعد الدفع.")} />
          {picker}
        </section>
        <AdminStep11Gate locale={locale} current="prestataires" />
      </div>,
    );
  }

  const name = organizations.find((item) => item.id === organizationId)?.name ?? t("Sous-traitant", "المقاول من الباطن");
  const account = (field: string, label: string, type: string, kind: "RECEIVABLE" | "REVENUE" | "TAX") => (
    <WorkspaceField id={`closing-${field}`} label={label}>
      <select id={`closing-${field}`} required name={field} defaultValue={commissionAccountId(data.accounts, kind, data.policies[0]?.currency ?? "MAD") ?? ""}>
        <option value="" disabled>{t("Choisir", "اختاروا")}</option>
        {data.accounts.filter((row) => row.type === type).map((row) => <option key={row.id} value={row.id}>{commissionAccountLabel(row.code, locale)} · {row.currency}</option>)}
      </select>
    </WorkspaceField>
  );
  return context.wrap(
    <div className="client-page">
      <section id="allocation" tabIndex={-1} className="client-card scroll-mt-24" aria-labelledby="provider-allocation">
        <WorkspaceHeading id="provider-allocation" Icon={Shuffle} title={name} detail={t("Rattachez un paiement reçu à une facture ouverte.", "اربطوا دفعة مستلمة بفاتورة مفتوحة.")}>
          <Link className="admin-soft-cta" href={base}>{t("Voir tous les sous-traitants", "عرض كل المقاولين")}</Link>
        </WorkspaceHeading>
        {data.payments.length && data.invoices.length ? <FinanceAllocationForm locale={locale} payments={data.payments} invoices={data.invoices} /> : <p>{data.invoices.length ? t("Aucun paiement reçu n’attend d’être rattaché.", "لا توجد دفعة مستلمة تنتظر الربط.") : t("Aucune facture ouverte.", "لا توجد فاتورة مفتوحة.")}</p>}
      </section>
      <WorkspaceDisclosure id="dossier" Icon={ReceiptText} title={t("Factures, relevés et contestations", "الفواتير والكشوف والاعتراضات")} detail={t("Tout ce qui concerne ses paiements à la plateforme.", "كل ما يخص مدفوعاته للمنصة.")} open>
        {workspace ? <ProviderBillingWorkspace value={workspace} locale={locale} organizationId={organizationId} admin /> : <p role="alert">{t("Ses factures ne se sont pas chargées. Rechargez la page.", "لم يتم تحميل فواتيره. أعيدوا تحميل الصفحة.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="cloture" Icon={Settings2} tone="mint" title={t("Règles de paiement", "قواعد الدفع")} detail={t("Délais et comptes utilisés à la clôture. Une autre personne approuve chaque règle.", "الآجال والحسابات المعتمدة عند الإقفال. يعتمد شخص آخر كل قاعدة.")}>
        {data.policies.length ? (
          <ul className="ws-cards">
            {data.policies.map((policy) => (
              <li key={policy.id}>
                <div className="ws-cards__head"><h3>{policy.reference}</h3><span className="client-status-chip" data-tone={policy.decision === true ? "mint" : policy.decision === false ? "coral" : "peach"}>{policy.decision === true ? t("Approuvée", "معتمدة") : policy.decision === false ? t("Refusée", "مرفوضة") : t("À approuver", "في انتظار الاعتماد")}</span></div>
                <dl className="ws-lines">
                  <div><dt>{t("Devise", "العملة")}</dt><dd>{policy.currency}</dd></div>
                  <div><dt>{t("Pour payer", "للدفع")}</dt><dd>{t(`${policy.due_days} jours`, `${policy.due_days} يوماً`)}</dd></div>
                  <div><dt>{t("Pour contester", "للاعتراض")}</dt><dd>{t(`${policy.dispute_days} jours`, `${policy.dispute_days} يوماً`)}</dd></div>
                </dl>
                {policy.decision !== null ? null : policy.created_by === context.access.userId ? <p className="client-access-note">{t("Vous avez proposé cette règle : une autre personne doit l’approuver.", "أنتم من اقترح هذه القاعدة: يجب أن يعتمدها شخص آخر.")}</p> : <FinanceDecisionForm locale={locale} operation="policyDecision" id={policy.id} choices />}
              </li>
            ))}
          </ul>
        ) : null}
        <h3 className="my-4 font-semibold">{t("Proposer une règle", "اقتراح قاعدة")}</h3>
        <FinanceDecisionForm locale={locale} operation="policy">
          <input type="hidden" name="org" value={organizationId} />
          <div className="ws-form">
            <WorkspaceField id="closing-currency" label={t("Devise (trois lettres)", "العملة (ثلاثة أحرف)")}><input id="closing-currency" name="currency" type="text" required pattern="[A-Z]{3}" defaultValue={data.policies[0]?.currency ?? ""} placeholder="MAD" /></WorkspaceField>
            <WorkspaceField id="closing-due" label={t("Jours pour payer", "أيام الدفع")}><input id="closing-due" name="dueDays" type="number" min={1} required /></WorkspaceField>
            <WorkspaceField id="closing-dispute" label={t("Jours pour contester", "أيام الاعتراض")}><input id="closing-dispute" name="disputeDays" type="number" min={1} required /></WorkspaceField>
            <WorkspaceField id="closing-from" label={t("À partir du", "ابتداءً من")}><input id="closing-from" name="effectiveFrom" type="date" required /></WorkspaceField>
            <WorkspaceField id="closing-reference" label={t("Référence du contrat", "مرجع العقد")}><input id="closing-reference" name="reference" type="text" required /></WorkspaceField>
            {account("receivable", t("Compte des sommes dues", "حساب الذمم المدينة"), "ASSET", "RECEIVABLE")}
            {account("revenue", t("Compte des revenus", "حساب الإيراد"), "REVENUE", "REVENUE")}
            {account("tax", t("Compte de TVA", "حساب الضريبة"), "LIABILITY", "TAX")}
          </div>
        </FinanceDecisionForm>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="changer" Icon={FolderOpen} title={t("Ouvrir les comptes d’un autre sous-traitant", "فتح حسابات مقاول آخر")}>{picker}</WorkspaceDisclosure>
      <AdminStep11Gate locale={locale} query={`?organizationId=${organizationId}`} current="prestataires" />
    </div>,
  );
}

import { FileText,Receipt,Scale,TrendingUp,Wallet } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { ShortReference } from "@/modules/shared/ui/short-reference";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { statementExport } from "@/modules/franchise/data/documents/model";
import { formatMinor } from "@/modules/franchise/data/governance/model";
import { franchiseMandateName,requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("finance/releves");

const PROOFS: Record<string, [string, string]> = {
  PROFIT_CLOSURE: ["Clôture du bénéfice", "إقفال الربح"],
  ENTRY_FEE_WITHHOLDING: ["Retenue du droit d’entrée", "اقتطاع حق الدخول"],
};

function proofLabel(type: string, locale: "fr" | "ar"): string {
  return PROOFS[type]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "وثيقة محاسبية" : "Écriture comptable");
}

function accessLabel(action: string, outcome: string, locale: "fr" | "ar"): string {
  const ar = locale === "ar";
  const what = action === "VIEW" ? (ar ? "عرض الكشف" : "Relevé consulté") : ar ? "تصدير الكشف" : "Relevé exporté";
  return outcome === "ALLOWED" ? what : `${what} — ${ar ? "مرفوض" : "refusé"}`;
}

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; closureId: string }>;
  searchParams: Promise<{ franchiseId?: string; organizationId?: string }>;
}) {
  const [{ locale, closureId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !z.string().uuid().safeParse(closureId).success) notFound();
  const { space, result: library } = await requireFranchiseLibrary({
    returnPath: `/${locale}/franchise/finance/releves/${closureId}`,
    returnQuery: query,
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
  });
  if (library.status === "error") {
    return <FranchiseAccessPage locale={locale} space={space} reason={library.reason} active="finance" returnPath={space.currentPath} />;
  }
  const franchiseId = query.franchiseId ?? library.workspace.mandate.franchiseId;
  if (!z.string().uuid().safeParse(franchiseId).success) notFound();
  const client = await getSupabaseServerClient();
  const response = await client.rpc("franchise_statement_export", {
    p_franchise_id: franchiseId,
    p_closure_id: closureId,
    p_format: "VIEW",
  });
  const parsed = statementExport.safeParse(response.data);
  const ar = locale === "ar";
  const c = franchiseCopy(locale);
  const suffix = `${space.selectedQuery || `?franchiseId=${franchiseId}${query.organizationId ? `&organizationId=${encodeURIComponent(query.organizationId)}` : ""}`}`;
  return (
    <FranchiseAppShell
      languagePath={space.currentPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      mandates={space.mandates}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="finance"
      title={ar ? "كشف حصة صاحب الامتياز" : "Relevé de la part franchisé"}
      lead={c.finLead}
      kicker={c.kicker}
      mandateName={franchiseMandateName(library)}
    >
      <main className="client-page" dir={ar ? "rtl" : "ltr"}>
        {response.error || !parsed.success ? (
          <p role="alert">{ar ? "هذا الكشف غير متاح أو أن صلاحية الوصول انتهت." : "Ce relevé est indisponible ou votre autorisation a expiré."}</p>
        ) : (
          <>
            <WorkspaceFigures
              title={ar ? "كشف الفترة" : "Relevé de la période"}
              items={[
                { id: "share", label: ar ? "حصتكم" : "Votre part", value: <bdi>{formatMinor(parsed.data.shareMinor, parsed.data.currency, locale)}</bdi>, tone: "mint", Icon: Wallet },
                { id: "revenue", label: ar ? "الإيرادات دون ضرائب" : "Recettes hors taxes", value: <bdi>{formatMinor(parsed.data.revenueMinor, parsed.data.currency, locale)}</bdi>, tone: "violet", Icon: TrendingUp },
                { id: "costs", label: ar ? "التكاليف والمبالغ المسترجعة" : "Coûts et remboursements", value: <bdi>{formatMinor(parsed.data.costsMinor, parsed.data.currency, locale)}</bdi>, tone: "coral", Icon: Receipt },
                { id: "profit", label: ar ? "الربح القابل للتوزيع" : "Bénéfice distribuable", value: <bdi>{formatMinor(parsed.data.profitMinor, parsed.data.currency, locale)}</bdi>, tone: "peach", Icon: Scale },
              ]}
            />
            <section className="client-card" aria-labelledby="statement">
              <WorkspaceHeading
                id="statement"
                Icon={FileText}
                title={ar ? "الفترة" : "Période du relevé"}
                detail={`${readableDate(parsed.data.periodStart, locale)} — ${readableDate(parsed.data.periodEnd, locale)}`}
              >
                <Link className="client-ghost-link" href={`/${locale}/franchise/finance${suffix}`}>
                  {ar ? "العودة إلى المالية" : "Retour aux finances"}
                </Link>
                <a className="client-cta" href={`/${locale}/franchise/finance/releves/${closureId}/export${suffix}`}>
                  {ar ? "تنزيل الكشف (CSV)" : "Télécharger le relevé (CSV)"}
                </a>
              </WorkspaceHeading>
              <dl className="ws-lines">
                <div>
                  <dt>{ar ? "وقت إقفال الإدخالات" : "Écritures prises en compte jusqu’au"}</dt>
                  <dd>{parsed.data.cutoffAt ? readableDate(parsed.data.cutoffAt, locale) : ar ? "غير محدد" : "Non précisé"}</dd>
                </div>
                <div>
                  <dt>{ar ? "نسخة الكشف" : "Version du relevé"}</dt>
                  <dd>
                    <bdi>{parsed.data.version}</bdi>
                  </dd>
                </div>
              </dl>
              <h3>{ar ? "ما يستند إليه الكشف" : "Ce qui justifie ce relevé"}</h3>
              {parsed.data.proofs.length === 0 ? (
                <p className="client-access-note">{ar ? "لا يوجد إثبات مرتبط." : "Aucune pièce rattachée."}</p>
              ) : (
                <ul className="client-feed">
                  {[...new Map(parsed.data.proofs.map((proof) => [proof.referenceType, parsed.data.proofs.filter((other) => other.referenceType === proof.referenceType).length]))].map(([type, count]) => (
                    <li key={type}>
                      <span>
                        <strong>{proofLabel(type, locale)}</strong>
                        {count > 1 ? <small>{ar ? `${count} عمليات` : `${count} écritures`}</small> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <details className="ws-more">
                <summary>{ar ? "الأدلة التقنية وآخر عمليات الوصول" : "Preuves techniques et derniers accès"}</summary>
                <dl className="ws-lines">
                  <div>
                    <dt>{ar ? "بصمة الكشف" : "Empreinte du relevé"}</dt>
                    <dd dir="ltr">
                      <ShortReference value={parsed.data.contentHash} />
                    </dd>
                  </div>
                  <div>
                    <dt>{ar ? "نسخة القاعدة" : "Version de la règle"}</dt>
                    <dd dir="ltr">
                      <ShortReference value={parsed.data.ruleVersionId} />
                    </dd>
                  </div>
                  {parsed.data.proofs.map((proof, index) => (
                    <div key={index}>
                      <dt>{proofLabel(proof.referenceType, locale)}</dt>
                      <dd dir="ltr">
                        <ShortReference value={proof.referenceId} /> · <ShortReference value={proof.proofHash} />
                      </dd>
                    </div>
                  ))}
                </dl>
                <ul className="client-feed">
                  {parsed.data.accessHistory.map((event, index) => (
                    <li key={index}>
                      <span>
                        <strong>{accessLabel(event.action, event.outcome, locale)}</strong>
                        <small>
                          <time dateTime={event.at}>{casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.at))}</time>
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </section>
          </>
        )}
      </main>
    </FranchiseAppShell>
  );
}

import { ShortReference } from "@/modules/shared/ui/short-reference";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { statementExport } from "@/modules/franchise/data/documents/model";
import { formatMinor } from "@/modules/franchise/data/governance/model";
import { franchiseMandateName, requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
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
  const what = action === "VIEW" ? (ar ? "عرض الكشف" : "Relevé consulté") : (ar ? "تصدير الكشف" : "Relevé exporté");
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
    return (
      <FranchiseAccessPage locale={locale} space={space} reason={library.reason} active="finance" returnPath={space.currentPath} />
    );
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
          <p role="alert">
            {ar ? "هذا الكشف غير متاح أو أن صلاحية الوصول انتهت." : "Ce relevé est indisponible ou votre autorisation a expiré."}
          </p>
        ) : (
          <article className="client-card space-y-4">
            <header className="client-priority-head">
              <h2>
                {ar ? "الفترة" : "Période"} : {readableDate(parsed.data.periodStart, locale)} — {readableDate(parsed.data.periodEnd, locale)}
              </h2>
              <span className="client-status-chip" data-tone="mint" dir="ltr">v{parsed.data.version}</span>
            </header>
            <dl className="franchise-props">
              <div><dt>{ar ? "الإيرادات دون ضرائب" : "Recettes hors taxes"}</dt><dd>{formatMinor(parsed.data.revenueMinor, parsed.data.currency, locale)}</dd></div>
              <div><dt>{ar ? "التكاليف والمبالغ المسترجعة" : "Coûts et remboursements"}</dt><dd>{formatMinor(parsed.data.costsMinor, parsed.data.currency, locale)}</dd></div>
              <div><dt>{ar ? "الربح القابل للتوزيع" : "Bénéfice distribuable"}</dt><dd>{formatMinor(parsed.data.profitMinor, parsed.data.currency, locale)}</dd></div>
              <div><dt>{ar ? "حصتكم" : "Votre part"}</dt><dd><strong>{formatMinor(parsed.data.shareMinor, parsed.data.currency, locale)}</strong></dd></div>
              <div><dt>{ar ? "وقت إقفال الإدخالات" : "Limite des écritures"}</dt><dd>{parsed.data.cutoffAt ? readableDate(parsed.data.cutoffAt, locale) : "—"}</dd></div>
              <div><dt>{ar ? "نسخة القاعدة" : "Version de la règle"}</dt><dd dir="ltr"><ShortReference value={parsed.data.ruleVersionId} /></dd></div>
            </dl>
            <div className="my-4">
              <a
                className="franchise-tool franchise-tool-primary"
                href={`/${locale}/franchise/finance/releves/${closureId}/export${suffix}`}
              >
                {ar ? "تصدير CSV بوحدات نقدية دقيقة" : "Exporter en CSV avec montants exacts"}
              </a>
            </div>
            <h2>{ar ? "مراجع الإثبات" : "Références des preuves"}</h2>
            <ul className="client-feed">
              {parsed.data.proofs.map((proof, index) => (
                <li key={index}>
                  <span><strong>{proofLabel(proof.referenceType, locale)}</strong><small dir="ltr"><ShortReference value={proof.referenceId} /> · <ShortReference value={proof.proofHash} /></small></span>
                </li>
              ))}
            </ul>
            <details>
              <summary>{ar ? "بصمة الكشف وعمليات الوصول" : "Empreinte du relevé et derniers accès"}</summary>
              <p className="break-all font-mono text-sm" dir="ltr">SHA-256 · {parsed.data.contentHash}</p>
              <ul className="client-feed">
                {parsed.data.accessHistory.map((event, index) => (
                  <li key={index}>
                    <span><strong>{accessLabel(event.action, event.outcome, locale)}</strong><small><time dateTime={event.at}>{casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.at))}</time></small></span>
                  </li>
                ))}
              </ul>
            </details>
          </article>
        )}
        <Link className="franchise-tool" href={`/${locale}/franchise/finance${suffix}`}>
          {ar ? "العودة إلى المالية" : "Retour aux finances"}
        </Link>
      </main>
    </FranchiseAppShell>
  );
}

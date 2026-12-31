import { CalendarDays,CheckCircle2,History,ShieldCheck,Users } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { networkStateLabel,networkStateTone } from "@/modules/franchise/data/network/filters";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { SignaturePreparationLink } from "@/modules/shared/ui/signer-preparation/link";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { MissingFranchiseReferenceContext } from "@/modules/franchise/screens/missing-reference-context";
import { requireFranchiseMandate } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("fournisseurs/contrats");

const history = z.object({
  organizationId: z.string().uuid(),
  name: z.string(),
  selectedId: z.string().uuid(),
  history: z.array(
    z.object({
      id: z.string().uuid(),
      version: z.number().int().positive(),
      companyStatus: z.string(),
      status: z.string(),
      expiresAt: z.string().nullable(),
      decidedAt: z.string(),
      ruleVersion: z.string(),
      reason: z.string(),
    }),
  ),
});

export default async function PartnerContractPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; decisionId: string }>;
  searchParams: Promise<{ franchiseId?: string; organizationId?: string }>;
}) {
  const [{ locale, decisionId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !z.string().uuid().safeParse(decisionId).success) notFound();
  if (!z.string().uuid().safeParse(query.franchiseId).success) return <MissingFranchiseReferenceContext locale={locale} organizationId={query.organizationId} />;
  const { space } = await requireFranchiseMandate({
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
    returnPath: `/${locale}/franchise/fournisseurs/contrats/${decisionId}`,
    returnQuery: query,
  });
  const client = await getSupabaseServerClient();
  const response = await client.rpc("franchise_partner_contract_history", { p_franchise_id: query.franchiseId, p_decision_id: decisionId });
  const parsed = history.safeParse(response.data);
  const ar = locale === "ar";
  const latest = parsed.success ? parsed.data.history[0] : undefined;
  const c = franchiseCopy(locale);
  const suffix = new URLSearchParams({ franchiseId: query.franchiseId!, ...(query.organizationId ? { organizationId: query.organizationId } : {}) });
  return (
    <FranchiseAppShell
      languagePath={space.currentPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      mandates={space.mandates}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="network"
      title={ar ? "قرارات عقد الشراكة" : "Décisions du contrat partenaire"}
      lead={c.kicker}
    >
      <main className="client-page" dir={ar ? "rtl" : "ltr"}>
        {response.error || !parsed.success ? (
          <p role="alert">{ar ? "العقد غير متاح أو انتهت صلاحية الوصول." : "Le contrat est indisponible ou votre autorisation a expiré."}</p>
        ) : (
          <>
            <WorkspaceFigures
              title={parsed.data.name}
              items={[
                { id: "name", label: ar ? "المهني" : "Professionnel", value: parsed.data.name, tone: "violet", Icon: Users },
                { id: "state", label: ar ? "حالة العقد" : "État du contrat", value: latest ? networkStateLabel(latest.status, locale) : ar ? "لا قرار" : "Aucune décision", tone: "mint", Icon: ShieldCheck },
                {
                  id: "company",
                  label: ar ? "التحقق من المقاولة" : "Vérification de l’entreprise",
                  value: latest ? networkStateLabel(latest.companyStatus, locale) : ar ? "غير محدد" : "Non précisé",
                  tone: latest && networkStateTone(latest.companyStatus) === "mint" ? "mint" : "coral",
                  Icon: CheckCircle2,
                },
                {
                  id: "end",
                  label: ar ? "ينتهي في" : "Échéance",
                  value: latest?.expiresAt ? readableDate(latest.expiresAt, locale) : ar ? "بدون تاريخ انتهاء" : "Sans date de fin",
                  tone: "peach",
                  Icon: CalendarDays,
                },
              ]}
            />
            <section className="client-card" aria-labelledby="contract-history">
              <WorkspaceHeading
                id="contract-history"
                Icon={History}
                title={ar ? "سجل القرارات" : "Historique des décisions"}
                detail={ar ? "كل قرار محفوظ كما اتُّخذ." : "Chaque décision est conservée telle qu’elle a été prise."}
              >
                <Link className="client-ghost-link" href={`/${locale}/franchise/documents/renouvellements?${suffix}`}>
                  {ar ? "الوثائق والمواعيد" : "Documents et échéances"}
                </Link>
              </WorkspaceHeading>
              <ol className="ws-cards" data-wide="true">
                {parsed.data.history.map((entry, index) => (
                  <li key={entry.id} className="client-card" aria-current={entry.id === decisionId ? "true" : undefined}>
                    <div className="ws-cards__head">
                      <h3>
                        {ar ? "نسخة" : "Version"} <bdi>{entry.version}</bdi>
                        {index === 0 ? (ar ? " · آخر قرار" : " · dernière décision") : ""}
                      </h3>
                      <span className="client-status-chip" data-tone={networkStateTone(entry.status)}>
                        {networkStateLabel(entry.status, locale)}
                      </span>
                    </div>
                    <dl className="ws-lines">
                      <div>
                        <dt>{ar ? "اتخذ في" : "Décidé le"}</dt>
                        <dd>
                          <time dateTime={entry.decidedAt}>{entry.decidedAt ? readableDate(entry.decidedAt, locale) : ar ? "غير مؤرخ" : "Non daté"}</time>
                        </dd>
                      </div>
                      <div>
                        <dt>{ar ? "ينتهي في" : "Échéance"}</dt>
                        <dd>{entry.expiresAt ? readableDate(entry.expiresAt, locale) : ar ? "بدون تاريخ انتهاء محدد" : "Sans échéance définie"}</dd>
                      </div>
                      <div>
                        <dt>{ar ? "التعليل" : "Motif"}</dt>
                        <dd>{entry.reason}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
        <SignaturePreparationLink locale={locale} />
      </main>
    </FranchiseAppShell>
  );
}

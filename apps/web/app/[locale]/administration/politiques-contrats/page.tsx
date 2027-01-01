import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { casablancaDayKey } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { sensitivePageContext,adminReadFailure } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { loadEveryContractPolicy } from "@/modules/admin/screens/contract-policies/load-all";
import { ContractPolicyPanel } from "@/modules/admin/screens/contract-policies/panel";
export default async function ContractPoliciesPage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  const context = await sensitivePageContext({ locale, path: "politiques-contrats", active: "finance", title: ar ? "نصوص العقود والعمولات" : "Clauses et commissions des contrats", lead: ar ? "النصوص والنسب المعتمدة في كل عقد جديد. وكل نسخة جديدة يعتمدها شخص ثانٍ." : "Les textes et les taux repris dans chaque nouveau contrat. Toute nouvelle version est approuvée par une deuxième personne.", roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "COMPLIANCE_MANAGER", "FINANCE_MANAGER", "READ_ONLY_AUDITOR"] });
  if (context.status === "blocked") return context.view;
  const client = context.access.client;
  const result = await loadEveryContractPolicy((page) => client.rpc("get_admin_contract_policy_console_v1", {p_page: page}));
  const keys: Record<string, string> = {create: randomUUID()};
  if (result.status === "success") for (const policy of result.value.policies) keys[policy.id] = randomUUID();
  return context.wrap(<div className="client-page">
    {result.status === "error" ? <WorkspaceFailure locale={locale} reason={adminReadFailure(result.error)} returnPath={context.selfPath} /> : <ContractPolicyPanel locale={locale} data={result.value} today={casablancaDayKey(new Date())} actorId={context.access.userId} keys={keys}/>}
  </div>);
}

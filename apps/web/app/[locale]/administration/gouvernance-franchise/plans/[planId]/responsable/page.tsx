import { notFound } from "next/navigation";
import Link from "@/modules/shared/ui/intent-link";
import { Gavel,UserRoundCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { sensitivePageContext, adminReadFailure } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { planOwnerContextSchema } from "@/modules/franchise/data/performance/owner-context";
import { NativePlanOwnerControls } from "@/modules/franchise/screens/performance/native-owner-controls";
import { NativePlanDecisionForm } from "@/modules/franchise/screens/performance/native-plan-form";
const canDecide = (data: { canApprovePlan: boolean; canCompletePlan: boolean; canRejectPlan: boolean }) => data.canApprovePlan || data.canCompletePlan || data.canRejectPlan;

export default async function NativePlanOwnerPage({ params }: { params: Promise<{ locale: string; planId: string }> }) {
  const { locale, planId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(planId).success) notFound();
  const ar = locale === "ar";
  const context = await sensitivePageContext({ locale, active: "pilot", path: `gouvernance-franchise/plans/${planId}/responsable`, title: ar ? "مسؤول الخطة التصحيحية" : "Responsable du plan d’action", lead: ar ? "من ينفذ الخطة، ثم قراركم. يؤكد شخصان كل تعيين." : "Qui suit le plan, puis votre décision. Deux personnes valident chaque nomination.", roles: ["SUPER_ADMIN", "MATRICIA_ADMIN"] });
  if (context.status === "blocked") return context.view;
  const response = await context.access.client.rpc("get_franchise_control_owner_context_v1", { p_plan_id: planId });
  const parsed = response.error ? null : planOwnerContextSchema.safeParse(response.data);
  return context.wrap(<div className="client-page"><Link className="client-text-link" href={`/${locale}/administration/command-center`}>{ar ? "العودة إلى المهام الإدارية" : "Retour aux tâches administratives"}</Link>
    {parsed?.success ? <><section className="client-card" aria-labelledby="plan-owner"><WorkspaceHeading id="plan-owner" Icon={UserRoundCheck} title={ar ? "من يتابع الخطة" : "Qui suit ce plan"}/><NativePlanOwnerControls locale={locale} planId={planId} context={parsed.data}/></section><section className="client-card" aria-labelledby="plan-decision"><WorkspaceHeading id="plan-decision" Icon={Gavel} tone="coral" title={ar ? "قراركم في الخطة" : "Votre décision sur le plan"} detail={canDecide(parsed.data) ? undefined : ar ? "لا قرار متاح لكم الآن: عيّنوا مسؤولاً، أو اتركوا القرار لشخص آخر." : "Aucune décision possible pour vous maintenant : nommez d’abord un responsable, ou laissez une autre personne décider."}/>{canDecide(parsed.data) ? <NativePlanDecisionForm locale={locale} planId={planId} canApprove={parsed.data.canApprovePlan} canReject={parsed.data.canRejectPlan} canComplete={parsed.data.canCompletePlan}/> : null}</section></> : <WorkspaceFailure locale={locale} reason={adminReadFailure(response.error)} returnPath={context.selfPath} supportReference="FRANCHISE_PLAN_OWNER"/>}
  </div>);
}

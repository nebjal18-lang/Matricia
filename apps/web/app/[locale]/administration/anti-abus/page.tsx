import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { hasPlatformRole,loadMyPlatformAccess,mfaRequiredMessage } from "@/modules/shared/lib/account-security/platform-access";
import {
buildDemoAbuseCases,
buildDemoAbuseRules,
canApplyAdminDemoAntiAbuse,
} from "@/modules/admin/data/spaces/demo-anti-abuse";
import { AntiAbusePanel } from "@/modules/admin/screens/anti-abus/anti-abuse-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";

const MUTATION_ROLES = new Set(["SUPER_ADMIN", "MATRICIA_ADMIN"]);

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const access = await loadMyPlatformAccess();
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/anti-abus` }));
  const client = access.status === "ok" ? access.client : null;
  const needsMfa = access.status === "ok" && hasPlatformRole(access.roles, [...MUTATION_ROLES, "COMPLIANCE_MANAGER", "READ_ONLY_AUDITOR"]) && !access.requirementSatisfied;
  const [rules, cases] = client && !needsMfa
    ? await Promise.all([
        client.from("abuse_rule_versions").select("id,rule_code,version,event_type,window_seconds,max_events,review_score,block_score,status").order("created_at", { ascending: false }).limit(100),
        client.from("abuse_review_cases").select("id,subject_type,subject_hash,risk_score,event_count,recommended_action,status,row_version,opened_at").eq("status", "OPEN").order("risk_score", { ascending: false }).limit(100),
      ])
    : [{ error: access.status === "error" ? { code: "42501" } : null, data: [] }, { error: null, data: [] }];

  const demoOn = canApplyAdminDemoAntiAbuse();
  const failed = demoOn || needsMfa ? null : (rules.error ?? cases.error);
  const canMutate = access.status === "ok" && access.requirementSatisfied && hasPlatformRole(access.roles, [...MUTATION_ROLES]);
  const ruleRows = demoOn ? buildDemoAbuseRules() : ((rules.data ?? []) as never[]);
  const caseRows = demoOn ? buildDemoAbuseCases() : ((cases.data ?? []) as never[]);
  const ar = locale === "ar";

  return (
    <AdminModulePage
      locale={locale}
      active="pilot"
      path="anti-abus"
      title={ar ? "مراقبة إساءة الاستخدام" : "Contrôle des abus"}
      lead={ar ? "قواعد ترصد السلوك غير العادي، وحالات يقرر فيها شخص." : "Des règles repèrent les comportements inhabituels. Une personne décide de la suite."}
    >
      {needsMfa ? (
        <Alert variant="destructive">
          <AlertTitle>{mfaRequiredMessage(locale)}</AlertTitle>
          <AlertDescription>{ar ? "الملفات تبقى مخفية حتى تفعيل العامل الثاني." : "Les dossiers restent masqués tant que la double vérification n’est pas active."}</AlertDescription>
        </Alert>
      ) : failed ? (
        <Alert variant="destructive">
          <AlertTitle>{ar ? (failed.code === "42501" ? "الوصول مرفوض" : "تعذر التحميل") : (failed.code === "42501" ? "Accès refusé" : "Chargement impossible")}</AlertTitle>
          <AlertDescription>{ar ? "تعذرت قراءة القائمة. تحققوا من صلاحياتكم أو أعيدوا المحاولة." : "La liste n’a pas pu être lue. Vérifiez vos droits ou réessayez."}</AlertDescription>
        </Alert>
      ) : (
        <AntiAbusePanel locale={locale} rules={ruleRows as never} cases={caseRows as never} canMutate={canMutate && !demoOn} />
      )}
    </AdminModulePage>
  );
}

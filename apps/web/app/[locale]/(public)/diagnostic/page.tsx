import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { localizedRouteMetadata } from "@/modules/shared/lib/seo/metadata";
import { AdaptivePrediagnosticFlow } from "@/modules/public/ui/journey/adaptive-prediagnostic-flow";
import { loadPublishedPrediagnosticRules } from "@/modules/public/data/prediagnostic/rules-repository";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { evaluatePublicPrediagnostic, savePublicPrediagnostic } from "./prediagnostic-actions";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params; if (!isLocale(locale)) return {};
  return localizedRouteMetadata(locale, "/diagnostic", locale === "fr" ? "Prédiagnostic entreprise | Matricia" : "تقييم أولي للشركة | ماتريسيا", locale === "fr" ? "Répondez à quelques questions, sans inscription, pour repérer les priorités de votre entreprise et savoir par où commencer." : "أجيبوا عن بعض الأسئلة دون تسجيل لمعرفة أولويات مؤسستكم ومن أين تبدؤون.");
}

/** Client organizations in which the signed-in user may save a prediagnostic. */
async function writableClientOrganizations(): Promise<{ authenticated: boolean; organizations: { id: string; name: string }[] }> {
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { authenticated: false, organizations: [] };
  const memberships = await client.from("organization_memberships").select("id,organization_id").eq("user_id", auth.user.id).eq("status", "ACTIVE").limit(100);
  const membershipIds = (memberships.data ?? []).map((membership) => membership.id);
  const roles = membershipIds.length ? await client.from("organization_member_roles").select("membership_id").in("membership_id", membershipIds).in("role_code", ["CLIENT_OWNER", "CLIENT_ADMIN", "CLIENT_BUYER"]).is("revoked_at", null).limit(300) : { data: [], error: null };
  const writableMembershipIds = new Set((roles.data ?? []).map((role) => role.membership_id));
  const organizationIds = [...new Set((memberships.data ?? []).filter((membership) => writableMembershipIds.has(membership.id)).map((membership) => membership.organization_id))];
  const organizationResult = organizationIds.length ? await client.from("organizations").select("id,display_name").in("id", organizationIds).order("display_name").limit(100) : { data: [], error: null };
  return { authenticated: true, organizations: (organizationResult.data ?? []).map((organization) => ({ id: organization.id, name: organization.display_name })) };
}

export default async function DiagnosticPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams?: Promise<{ reprendre?: string | string[] }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  const [published, account, query] = await Promise.all([loadPublishedPrediagnosticRules(), writableClientOrganizations(), searchParams]);
  const setup = published ? { version: published.version, sectors: published.rules.sectors, sizes: published.rules.sizes } : null;
  return (
    <AdaptivePrediagnosticFlow
      locale={locale}
      setup={setup}
      evaluateAction={evaluatePublicPrediagnostic}
      account={account}
      saveAction={savePublicPrediagnostic}
      resumeSave={query?.reprendre === "enregistrer" && account.authenticated}
    />
  );
}

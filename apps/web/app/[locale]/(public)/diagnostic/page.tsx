import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { localizedRouteMetadata } from "@/modules/shared/lib/seo/metadata";
import { AdaptivePrediagnosticFlow } from "@/modules/public/ui/journey/adaptive-prediagnostic-flow";
import { loadPublishedPrediagnosticRules } from "@/modules/public/data/prediagnostic/rules-repository";
import { evaluatePublicPrediagnostic } from "./prediagnostic-actions";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params; if (!isLocale(locale)) return {};
  return localizedRouteMetadata(locale, "/diagnostic", locale === "fr" ? "Prédiagnostic entreprise | Matricia" : "تقييم أولي للشركة | ماتريسيا", locale === "fr" ? "Comprenez vos priorités avant d’agir." : "افهموا أولوياتكم قبل التحرك.");
}
export default async function DiagnosticPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  const published = await loadPublishedPrediagnosticRules();
  const setup = published ? { version: published.version, sectors: published.rules.sectors, sizes: published.rules.sizes } : null;
  return <AdaptivePrediagnosticFlow locale={locale} setup={setup} evaluateAction={evaluatePublicPrediagnostic} />;
}

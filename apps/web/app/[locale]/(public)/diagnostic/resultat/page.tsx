import type { Metadata } from "next";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { localizedRouteMetadata } from "@/modules/shared/lib/seo/metadata";
import DiagnosticPage from "../page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedRouteMetadata(locale, "/diagnostic", locale === "fr" ? "Résultat du prédiagnostic" : "نتيجة التقييم الأولي", locale === "fr" ? "Consultez le résultat indicatif de votre prédiagnostic et les priorités proposées." : "اطلعوا على النتيجة الإرشادية لتقييمكم الأولي والأولويات المقترحة.");
}

export default DiagnosticPage;

import Link from "@/modules/shared/ui/intent-link";
export function SignaturePreparationLink({ locale }: { locale: "fr" | "ar" }) {
  return <Link href={`/${locale}/signatures/preparation`} className="client-ghost-link">{locale === "ar" ? "إعداد توقيعاتي" : "Préparer mes signatures"}</Link>;
}

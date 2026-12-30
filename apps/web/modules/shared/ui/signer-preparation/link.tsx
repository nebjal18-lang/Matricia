import Link from "next/link";
export function SignaturePreparationLink({ locale }: { locale: "fr" | "ar" }) {
  return <Link href={`/${locale}/signatures/preparation`} className="client-ghost-link">{locale === "ar" ? "إعداد توقيعاتي" : "Préparer mes signatures"}</Link>;
}

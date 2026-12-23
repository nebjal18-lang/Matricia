import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { signatureSetupSchema } from "@/modules/shared/lib/signature-setup/model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { SignatureSetupPanel } from "@/modules/shared/ui/signature-setup/panel";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageTitleMetadata(params, { fr: "Préparer la signature", ar: "إعداد التوقيع" });
}

export default async function ContractSignatureSetupPage({ params }: { params: Promise<{ locale: string; contractId: string }> }) {
  const { locale, contractId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(contractId).success) notFound();
  const path = `/${locale}/signatures/contrat/${contractId}`;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: path }));
  const read = await client.rpc("get_contract_signature_setup_v1", { p_contract_id: contractId });
  if (read.error?.code === "42501") notFound();
  const setup = signatureSetupSchema.safeParse(read.data);
  const ar = locale === "ar";
  const back = setup.success && setup.data.side === "PROVIDER" ? `/${locale}/sous-traitant/contrats` : `/${locale}/client/contrats`;
  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <nav className="flex flex-wrap items-center justify-between gap-4">
        <Link href={back} className="min-h-11 py-2 underline">{ar ? "العقود" : "Contrats"}</Link>
        <Link href={`/${ar ? "fr" : "ar"}/signatures/contrat/${contractId}`} hrefLang={ar ? "fr" : "ar"} className="min-h-11 py-2 underline">{ar ? "Français" : "العربية"}</Link>
      </nav>
      <h1 className="text-2xl font-semibold">{ar ? "إعداد توقيع العقد" : "Préparer la signature du contrat"}</h1>
      {read.error || !setup.success
        ? <p className="client-card" role="alert">{ar ? "تعذر تحميل ملف التوقيع. أعيدوا المحاولة." : "Le dossier de signature n’a pas pu être chargé. Réessayez."}</p>
        : <SignatureSetupPanel setup={setup.data} locale={locale} />}
    </main>
  );
}

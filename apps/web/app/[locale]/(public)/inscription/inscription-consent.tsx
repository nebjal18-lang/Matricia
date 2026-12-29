"use client";

import Link from "next/link";
import type { EmailOtpLength } from "@/modules/shared/lib/auth/otp-config";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { OtpForm } from "../../connexion/otp-form";

/** Signup form: the email field is visible at once, the terms checkbox sits just above the send button. */
export function InscriptionConsent({ locale, nextPath, otpLength = 6 }: { locale: Locale; nextPath: string; otpLength?: EmailOtpLength }) {
  const fr = locale === "fr";
  const consent = (
    <>
      {fr ? "J’accepte les" : "أوافق على"}{" "}
      <Link className="underline" href={`/${locale}/conditions`}>{fr ? "Conditions d’utilisation" : "شروط الاستخدام"}</Link>
      {fr ? " et la " : " و "}
      <Link className="underline" href={`/${locale}/confidentialite`}>{fr ? "Politique de confidentialité" : "سياسة الخصوصية"}</Link>
      {fr ? " de Matricia." : " لدى ماتريسيا."}
    </>
  );
  return (
    <div className="mt-6">
      <OtpForm otpLength={otpLength} locale={locale} nextPath={nextPath} intent="registration" consent={consent} />
    </div>
  );
}

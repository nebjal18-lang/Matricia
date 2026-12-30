"use client";
import { useState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const refusals: Record<string, [string, string]> = {
  UNAUTHENTICATED: ["Votre session a expiré. Reconnectez-vous, puis relancez l’export.", "انتهت جلستكم. سجّلوا الدخول مجدداً ثم أعيدوا التصدير."],
  FORBIDDEN: [
    "Export refusé. Il faut une double authentification active et une demande vérifiée, rattachée à un compte précis.",
    "رُفض التصدير. يلزم تفعيل المصادقة الثنائية وطلب متحقق منه ومرتبط بحساب محدد.",
  ],
  BOUNDED_EXPORT_UNAVAILABLE: [
    "Volume trop important pour un export immédiat. Aucun fichier n’a été produit.",
    "الحجم أكبر من أن يُصدَّر فوراً. لم يُنشأ أي ملف.",
  ],
};
const unavailable: [string, string] = ["Export indisponible pour le moment. Aucun fichier n’a été téléchargé.", "التصدير غير متاح حالياً. لم يُنزَّل أي ملف."];

export function privacyExportRefusal(code: unknown, locale: Locale): string {
  const message = (typeof code === "string" ? refusals[code] : undefined) ?? unavailable;
  return locale === "ar" ? message[1] : message[0];
}

/** Télécharge l'export personnel et explique un refus sur place, sans quitter la page. */
export function PrivacyExportDownload({ locale, requestId }: { locale: Locale; requestId: string }) {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const ar = locale === "ar";

  async function download() {
    setPending(true);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/privacy/exports/${encodeURIComponent(requestId)}`, { cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: unknown } | null;
        setNotice({ tone: "error", text: privacyExportRefusal(body?.error, locale) });
        return;
      }
      const name = /filename="([^"]+)"/u.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? `privacy-${requestId}.json`;
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setNotice({ tone: "success", text: ar ? "نُزّل التصدير." : "Export téléchargé." });
    } catch {
      setNotice({ tone: "error", text: privacyExportRefusal(null, locale) });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-2">
      <button type="button" className="admin-soft-cta justify-self-start" disabled={pending} onClick={download}>
        {pending
          ? (ar ? "جارٍ التصدير…" : "Export en cours…")
          : (ar ? "إنشاء وتنزيل التصدير الشخصي المحمي" : "Générer et télécharger l’export personnel protégé")}
      </button>
      {notice ? <p role={notice.tone === "error" ? "alert" : "status"}>{notice.text}</p> : null}
    </div>
  );
}

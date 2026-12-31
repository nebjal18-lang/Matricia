"use client";

import { useEffect } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const SECTIONS: Record<string, { fr: string; ar: string }> = {
  gouvernance: { fr: "Autorisations de publication", ar: "تفويضات النشر" },
  calendrier: { fr: "Calendrier éditorial", ar: "التقويم التحريري" },
  connexions: { fr: "Comptes sociaux", ar: "الحسابات الاجتماعية" },
  attribution: { fr: "Résultats", ar: "النتائج" },
};

/** Opens the section named by the anchor, and says its name in the tab title. */
export function MarketingSectionFocus({ locale }: { locale: Locale }) {
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.replace(/^#/, "");
      const entry = SECTIONS[id];
      if (!entry) return;
      document.title = `${locale === "ar" ? entry.ar : entry.fr} · Matricia`;
      const section = document.getElementById(id);
      if (section instanceof HTMLDetailsElement) section.open = true;
      section?.scrollIntoView({ block: "start" });
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [locale]);

  return null;
}

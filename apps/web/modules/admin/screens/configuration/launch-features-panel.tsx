"use client";

import { ToggleRight } from "lucide-react";
import { useActionState } from "react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { LaunchFeature } from "@/modules/shared/lib/launch-features";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { setLaunchFeature,type LaunchFeatureState } from "./launch-feature-actions";

const copy = {
  fr: {
    title: "Fonctions côté client",
    lead: "Une fonction désactivée n’apparaît nulle part dans l’espace client. Le changement s’applique immédiatement.",
    on: "Activée",
    off: "Désactivée",
    enable: "Activer",
    disable: "Désactiver",
    pending: "Enregistrement…",
    success: "Changement enregistré.",
    denied: "Accès refusé : un compte administrateur avec double authentification est requis.",
    error: "Le changement n’a pas été enregistré. Réessayez.",
    features: {
      CREDITS: ["Crédits et Boxes", "Portefeuille de crédits, Boxes et avantages liés."],
      REWARDS: ["Récompenses", "Récompenses et suivi du parrainage."],
      FAVORITES: ["Fournisseurs favoris", "Liste des fournisseurs favoris."],
    },
  },
  ar: {
    title: "وظائف فضاء العميل",
    lead: "الوظيفة المعطلة لا تظهر في أي مكان بفضاء العميل. يسري التغيير فوراً.",
    on: "مفعّلة",
    off: "معطّلة",
    enable: "تفعيل",
    disable: "تعطيل",
    pending: "جارٍ الحفظ…",
    success: "تم حفظ التغيير.",
    denied: "تم رفض الوصول: يلزم حساب مسؤول بمصادقة ثنائية.",
    error: "لم يتم حفظ التغيير. أعيدوا المحاولة.",
    features: {
      CREDITS: ["الأرصدة والصناديق", "محفظة الأرصدة والصناديق والمزايا المرتبطة."],
      REWARDS: ["المكافآت", "المكافآت وتتبع الإحالة."],
      FAVORITES: ["المزودون المفضلون", "قائمة المزودين المفضلين."],
    },
  },
} as const;

export type LaunchFeatureRow = { code: LaunchFeature; open: boolean; idempotencyKey: string };

function Row({ locale, row }: { locale: Locale; row: LaunchFeatureRow }) {
  const t = copy[locale],
    [name, description] = t.features[row.code];
  const [state, action, pending] = useActionState(setLaunchFeature, { status: "idle" } as LaunchFeatureState);
  return (
    <li>
      <div>
        <strong>{name}</strong>{" "}
        <span className="client-status-chip" data-tone={row.open ? "mint" : "slate"} data-testid={`feature-${row.code}`}>
          {row.open ? t.on : t.off}
        </span>
        <small>{description}</small>
        <p role={state.status === "denied" || state.status === "error" ? "alert" : "status"} className="ws-form__status">
          {state.status === "idle" ? "" : t[state.status]}
        </p>
      </div>
      <form action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="feature" value={row.code} />
        <input type="hidden" name="open" value={String(!row.open)} />
        <input type="hidden" name="idempotencyKey" value={row.idempotencyKey} />
        <button type="submit" disabled={pending} aria-label={`${row.open ? t.disable : t.enable} : ${name}`} className="admin-soft-cta">
          {pending ? t.pending : row.open ? t.disable : t.enable}
        </button>
      </form>
    </li>
  );
}

export function LaunchFeaturesPanel({ locale, rows }: { locale: Locale; rows: LaunchFeatureRow[] }) {
  const t = copy[locale];
  return (
    <section className="client-card client-stack" aria-labelledby="launch-features-title">
      <WorkspaceHeading id="launch-features-title" Icon={ToggleRight} title={t.title} detail={t.lead} />
      <ul className="ws-lines ws-lines--list">
        {rows.map((row) => (
          <Row key={`${row.code}-${row.idempotencyKey}`} locale={locale} row={row} />
        ))}
      </ul>
    </section>
  );
}

"use client";

import { useActionState } from "react";
import { PencilRuler } from "lucide-react";
import type { AdminActionState } from "@/modules/admin/screens/command-center/actions";
import { ProductionReference } from "@/modules/admin/screens/spaces/production-reference";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { requestDsrRectification } from "./rectification-actions";

export type RectificationRequest = { requestId: string; organizationName: string; displayName: string; preferredLocale: string; profileVersion: number };

function RectificationForm({ item, locale, requestKey }: { item: RectificationRequest; locale: Locale; requestKey: string }) {
  const [state, action, pending] = useActionState(requestDsrRectification, { status: "idle" } as AdminActionState);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr), id = `rectify-${item.requestId}`;
  return (
    <li>
      <div className="ws-cards__head"><h3>{item.organizationName}</h3></div>
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} /><input type="hidden" name="idempotencyKey" value={requestKey} /><input type="hidden" name="requestId" value={item.requestId} /><input type="hidden" name="profileVersion" value={item.profileVersion} />
        <WorkspaceField id={`${id}-name`} label={t("Nom corrigé", "الاسم المصحح")}><input id={`${id}-name`} name="displayName" type="text" required minLength={2} maxLength={120} defaultValue={item.displayName} /></WorkspaceField>
        <WorkspaceField id={`${id}-language`} label={t("Langue", "اللغة")}><select id={`${id}-language`} name="preferredLocale" defaultValue={item.preferredLocale}><option value="fr-MA">Français</option><option value="ar-MA">العربية</option></select></WorkspaceField>
        <WorkspaceField wide id={`${id}-reason`} label={t("Motif et pièce vérifiée", "السبب والوثيقة المتحقق منها")}><textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} rows={2} /></WorkspaceField>
        <ProductionReference locale={locale} />
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Envoi…", "جارٍ الإرسال…") : t("Demander la correction", "طلب التصحيح")}</button>
          {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "success" ? t("Correction demandée. Deux personnes doivent l’approuver.", "تم طلب التصحيح. يجب أن يوافق عليه شخصان.") : t("La demande n’a pas été enregistrée. Rechargez la page, puis réessayez.", "لم يُسجل الطلب. أعيدوا تحميل الصفحة ثم حاولوا مجدداً.")}</p>}
        </div>
      </form>
    </li>
  );
}

export function DsrRectificationPanel({ items, locale, keys }: { items: RectificationRequest[]; locale: Locale; keys: Record<string, string> }) {
  const ar = locale === "ar";
  if (!items.length) return null;
  return (
    <WorkspaceDisclosure id="correction" open Icon={PencilRuler} title={ar ? "تصحيح اسم أو لغة" : "Corriger un nom ou une langue"} detail={ar ? "البريد والهاتف والوثائق المالية لا تتغير هنا." : "L’e-mail, le téléphone et les pièces financières ne changent pas ici."}>
      <ul className="ws-cards" data-wide>{items.map((item) => <RectificationForm key={item.requestId} item={item} locale={locale} requestKey={keys[item.requestId]!} />)}</ul>
    </WorkspaceDisclosure>
  );
}

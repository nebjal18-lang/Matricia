"use client";

import { useActionState,useId,useMemo } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { moroccoRegions } from "@/modules/shared/lib/geo/morocco-regions";
import { getPublicProviderTaxonomy } from "@/modules/public/data/provider-intent/model";
import { FolderPlus } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { openFranchiseApplicationInvite,type FranchiseApplicationInviteState } from "./invite-action";

const idle: FranchiseApplicationInviteState = { status: "idle" };

export function FranchiseApplicationInviteForm({
  locale,
  query,
  idempotencyKey,
  open,
}: {
  locale: "fr" | "ar";
  query: string;
  idempotencyKey: string;
  open: boolean;
}) {
  const fr = locale === "fr";
  const [state, action, pending] = useActionState(openFranchiseApplicationInvite, idle);
  const formId = useId();
  const domains = useMemo(() => getPublicProviderTaxonomy(locale).libraries, [locale]);
  const closeHref = `/${locale}/administration/candidatures-franchise${query}`;
  const openHref = (() => {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    params.set("ouvrir", "1");
    const qs = params.toString();
    return `/${locale}/administration/candidatures-franchise${qs ? `?${qs}` : ""}`;
  })();

  if (!open && state.status !== "success") {
    return (
      <div className="admin-franchise-invite-cta">
        <Link href={openHref} className="admin-primary-cta">
          {fr ? "Ouvrir un dossier" : "فتح ملف"}
        </Link>
      </div>
    );
  }

  return (
    <section className="client-card client-stack" aria-labelledby={`${formId}-title`}>
      <WorkspaceHeading id={`${formId}-title`} Icon={FolderPlus} tone="mint" title={fr ? "Ouvrir un dossier pour un candidat" : "فتح ملف لمترشح"} detail={fr
            ? "Le candidat reçoit un e-mail. La société, les pièces et le mandat restent à vérifier ensuite."
            : "يتوصل المترشح ببريد إلكتروني. تبقى الشركة والوثائق والتفويض للتحقق لاحقاً."} />
      {state.status === "success" ? (
        <p role="status" className="client-access-note">
          {fr
            ? `Dossier ${state.reference} ouvert${state.replayed ? " (déjà existant aujourd’hui)" : ""}${state.mailed ? " · e-mail envoyé" : state.replayed ? "" : " · e-mail non parti"}.`
            : `الملف ${state.reference} مفتوح${state.replayed ? " (موجود اليوم)" : ""}${state.mailed ? " · أُرسل البريد" : state.replayed ? "" : " · لم يُرسل البريد"}.`}
          {" "}
          <Link href={closeHref} className="client-text-link">{fr ? "Retour à la file" : "العودة إلى القائمة"}</Link>
        </p>
      ) : (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <WorkspaceField id={`${formId}-name`} label={fr ? "Nom du candidat" : "اسم المترشح"}><input id={`${formId}-name`} name="applicantName" required minLength={2} maxLength={120} autoComplete="name" /></WorkspaceField>
          <WorkspaceField id={`${formId}-email`} label={fr ? "E-mail" : "البريد"}><input id={`${formId}-email`} name="replyEmail" type="email" required maxLength={254} dir="ltr" autoComplete="email" /></WorkspaceField>
          <WorkspaceField id={`${formId}-territory`} label={fr ? "Territoire" : "الإقليم"}><select id={`${formId}-territory`} name="territoryCode" required defaultValue="">
            <option value="" disabled>{fr ? "Sélectionnez un territoire" : "اختاروا إقليماً"}</option>
            {moroccoRegions.map((region) => (
              <option key={region.code} value={region.code}>{fr ? region.nameFr : region.nameAr}</option>
            ))}
          </select></WorkspaceField>
          <WorkspaceField id={`${formId}-domain`} label={fr ? "Bibliothèque / domaine" : "المكتبة / المجال"}><select id={`${formId}-domain`} name="domainLabel" required defaultValue="">
            <option value="" disabled>{fr ? "Sélectionnez une bibliothèque" : "اختاروا مكتبة"}</option>
            {domains.map((library) => (
              <option key={library.code} value={`${library.code} — ${library.name}`}>{library.name}</option>
            ))}
          </select></WorkspaceField>
          <WorkspaceField id={`${formId}-reason`} label={fr ? "Pourquoi ouvrir ce dossier" : "سبب فتح الملف"} hint={fr ? "Gardé dans le journal. 3 caractères au moins." : "يُحفظ في السجل. 3 أحرف على الأقل."} wide><textarea id={`${formId}-reason`} aria-describedby={`${formId}-reason-hint`} name="reason" required minLength={3} maxLength={1000} rows={3} /></WorkspaceField>
          {state.status === "error" ? (
            <p role="alert" className="client-access-note" data-tone="coral">
              {state.reason === "MFA_REQUIRED"
                ? (fr ? "Confirmez votre second facteur avant d’inviter." : "أكدوا العامل الثاني قبل الدعوة.")
                : state.reason === "DENIED"
                  ? (fr ? "Ce compte ne peut pas ouvrir de dossier franchise." : "لا يمكن لهذا الحساب فتح ملف امتياز.")
                  : state.reason === "VALIDATION"
                    ? (fr ? "Vérifiez les champs du formulaire." : "تحققوا من حقول النموذج.")
                    : (fr ? "Invitation indisponible. Réessayez." : "الدعوة غير متاحة. أعيدوا المحاولة.")}
            </p>
          ) : null}
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta" disabled={pending}>
              {pending ? (fr ? "Ouverture…" : "جارٍ الفتح…") : (fr ? "Créer le dossier et inviter" : "إنشاء الملف والدعوة")}
            </button>
            <Link href={closeHref} className="client-ghost-link">{fr ? "Annuler" : "إلغاء"}</Link>
          </div>
        </form>
      )}
    </section>
  );
}

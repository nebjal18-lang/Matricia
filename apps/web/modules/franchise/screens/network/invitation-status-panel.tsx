"use client";
import { History } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

import { useActionState } from "react";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { loadFranchiseNetworkInvitationStatus } from "./invitation-status-action";
import type { NetworkInvitationStatusState } from "./invitation-status-model";

const copy = {
  fr: {
    title: "Suivi des invitations",
    load: "Voir le suivi",
    pending: "Chargement…",
    empty: "Aucune invitation dans ce mandat.",
    pageEmpty: "Aucune invitation sur cette page. Revenez à la page précédente.",
    session: "Session expirée. Reconnectez-vous pour consulter le suivi.",
    error: "Le suivi n’a pas pu être chargé. Réessayez.",
    forbidden: "Ce compte n’est pas autorisé à consulter les invitations de ce mandat.",
    previous: "Précédent",
    next: "Suivant",
    demo: "Test : remise simulée, aucun email réel",
    statuses: {
      QUEUED: "En attente d’envoi",
      SENT: "Envoyée",
      OPENED: "Ouverte par le destinataire vérifié",
      REGISTERED: "Organisation enregistrée",
      EXPIRED: "Expirée",
      REVOKED: "Révoquée",
    },
  },
  ar: {
    title: "متابعة الدعوات",
    load: "عرض التتبّع",
    pending: "جارٍ التحميل…",
    empty: "لا توجد دعوات في هذا التفويض.",
    pageEmpty: "لا توجد دعوات في هذه الصفحة. عودوا إلى الصفحة السابقة.",
    session: "انتهت الجلسة. سجّلوا الدخول للاطّلاع على التتبّع.",
    error: "تعذر تحميل التتبّع. أعيدوا المحاولة.",
    forbidden: "هذا الحساب غير مخوّل للاطّلاع على دعوات هذا التفويض.",
    previous: "السابق",
    next: "التالي",
    demo: "اختبار: تسليم محاكى دون بريد حقيقي",
    statuses: { QUEUED: "في انتظار الإرسال", SENT: "أُرسلت", OPENED: "فتحها المستلم المتحقّق منه", REGISTERED: "تم تسجيل المؤسسة", EXPIRED: "منتهية الصلاحية", REVOKED: "ملغاة" },
  },
} as const;

export function NetworkInvitationStatusPanel({ locale, franchiseId }: { locale: Locale; franchiseId: string }) {
  const [state, action, pending] = useActionState(loadFranchiseNetworkInvitationStatus, { status: "idle" } as NetworkInvitationStatusState);
  const c = copy[locale];
  return (
    <section className="client-card" aria-labelledby="invitation-status-title">
      <WorkspaceHeading id="invitation-status-title" Icon={History} tone="mint" title={c.title} detail={locale === "ar" ? "من فتح الدعوة ومن سجل مؤسسته." : "Qui a ouvert l’invitation, qui s’est inscrit."} />
      <form action={action} className="ws-actions">
        <input type="hidden" name="franchiseId" value={franchiseId} />
        <Button type="submit" name="page" value={state.status === "success" ? state.page : 1} variant="outline" disabled={pending}>
          {pending ? c.pending : c.load}
        </Button>
        {state.status === "success" && state.page > 1 ? (
          <Button type="submit" name="page" value={state.page - 1} variant="outline" disabled={pending}>
            {c.previous}
          </Button>
        ) : null}
        {state.status === "success" && state.page * 25 < state.total ? (
          <Button type="submit" name="page" value={state.page + 1} variant="outline" disabled={pending}>
            {c.next}
          </Button>
        ) : null}
      </form>
      {state.status === "error" ? <p role="alert">{state.reason === "FORBIDDEN" ? c.forbidden : state.reason === "UNAUTHENTICATED" ? c.session : c.error}</p> : null}
      {state.status === "success" ? (
        state.rows.length ? (
          <ul className="client-feed" aria-live="polite">
            {state.rows.map((i) => (
              <li key={i.id}>
                <span><strong><bdi dir="ltr">{i.contact_email}</bdi></strong>{i.delivery_mode === "NON_CONTRACTUAL_DEMO" ? <small>{c.demo}</small> : null}</span>
                <span className="client-status-chip" data-tone={i.status === "REGISTERED" ? "mint" : i.status === "EXPIRED" || i.status === "REVOKED" ? "coral" : "sky"}>{c.statuses[i.status]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">{state.total > 0 ? c.pageEmpty : c.empty}</p>
        )
      ) : null}
    </section>
  );
}

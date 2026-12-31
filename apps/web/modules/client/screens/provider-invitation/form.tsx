"use client";

import { useActionState, useId } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { acceptProviderClientInvitation, openProviderClientInvitation } from "./actions";
import type { ProviderInvitationState } from "./model";

const copy = {
  fr: {
    title: "Invitation de votre prestataire", lead: "Votre prestataire vous invite à suivre vos missions avec lui sur Matricia. Connectez-vous avec l’adresse qui a reçu l’invitation. Accepter enregistre définitivement que ce prestataire vous a fait connaître Matricia ; cela ne lui donne aucun accès à votre organisation.",
    open: "Ouvrir mon invitation", pending: "Vérification…", from: "Invitation de", select: "Votre organisation cliente", confirm: "Je confirme que ce prestataire m’a fait connaître Matricia pour cette organisation.", accept: "Accepter l’invitation",
    empty: "Aucune organisation cliente dont vous êtes propriétaire ou administrateur. Créez d’abord votre organisation.", passport: "Créer mon organisation cliente", success: "Invitation acceptée. Le lien avec votre prestataire est enregistré.", dashboard: "Ouvrir mon espace client",
    already: "Cette invitation a déjà été acceptée.", demo: "Environnement de démonstration : aucun courriel réel n’a été envoyé.", security: "Configurer ou vérifier le second facteur",
    errors: { VALIDATION: "Vérifiez le lien et le formulaire.", UNAUTHENTICATED: "Connectez-vous avec l’adresse qui a reçu l’invitation.", FORBIDDEN: "Cette adresse, ce lien ou cette organisation ne permet pas d’accepter l’invitation.", INACTIVE: "Cette invitation a expiré ou n’est plus active. Demandez-en une nouvelle à votre prestataire.", CONFLICT: "Cette organisation est déjà rattachée à un autre prestataire.", MFA_REQUIRED: "Activez ou vérifiez votre second facteur pour accepter.", FAILED: "Une erreur est survenue. Réessayez." },
  },
  ar: {
    title: "دعوة من مقدّم خدماتكم", lead: "يدعوكم مقدّم خدماتكم إلى متابعة مهامكم معه على ماتريسيا. سجّلوا الدخول بالبريد الذي استلم الدعوة. يسجّل القبول نهائياً أن هذا المقدّم عرّفكم بماتريسيا، دون أن يمنحه أي وصول إلى مؤسستكم.",
    open: "فتح دعوتي", pending: "جارٍ التحقّق…", from: "دعوة من", select: "مؤسستكم العميلة", confirm: "أؤكد أن هذا المقدّم عرّفني بماتريسيا لهذه المؤسسة.", accept: "قبول الدعوة",
    empty: "لا توجد مؤسسة عميلة تملكونها أو تديرونها. أنشئوا مؤسستكم أولاً.", passport: "إنشاء مؤسستي العميلة", success: "تم قبول الدعوة وتسجيل الرابط مع مقدّم خدماتكم.", dashboard: "فتح فضاء العميل",
    already: "تم قبول هذه الدعوة مسبقاً.", demo: "بيئة تجريبية: لم تُرسل أي رسالة حقيقية.", security: "إعداد العامل الثاني أو التحقق منه",
    errors: { VALIDATION: "تحققوا من الرابط والنموذج.", UNAUTHENTICATED: "سجّلوا الدخول بالبريد الذي استلم الدعوة.", FORBIDDEN: "هذا البريد أو الرابط أو المؤسسة لا يسمح بقبول الدعوة.", INACTIVE: "انتهت صلاحية الدعوة أو لم تعد نشطة. اطلبوا دعوة جديدة من مقدّم خدماتكم.", CONFLICT: "هذه المؤسسة مرتبطة مسبقاً بمقدّم آخر.", MFA_REQUIRED: "فعّلوا العامل الثاني أو تحققوا منه للقبول.", FAILED: "حدث خطأ. أعيدوا المحاولة." },
  },
} as const;

const idle: ProviderInvitationState = { status: "idle" };
export function ProviderClientInvitationForm({ locale, invitationId, token, idempotencyKey }: { locale: Locale; invitationId: string; token: string; idempotencyKey: string }) {
  const c = copy[locale], id = useId();
  const [opened, open, pendingOpen] = useActionState(openProviderClientInvitation, idle);
  const [accepted, accept, pendingAccept] = useActionState(acceptProviderClientInvitation, idle);
  const returnTo = `/${locale}/invitation-prestataire?${new URLSearchParams({ invitationId, token })}`;
  const hidden = <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="invitationId" value={invitationId} /><input type="hidden" name="token" value={token} /></>;
  const error = accepted.status === "error" ? accepted : opened.status === "error" ? opened : null;
  return <section className="space-y-5 rounded-xl border bg-card p-5 sm:p-8" aria-labelledby={`${id}-title`}>
    <h1 id={`${id}-title`} className="text-2xl font-semibold">{c.title}</h1><p>{c.lead}</p>
    {accepted.status === "success" ? <div role="status" className="space-y-4"><p>{c.success}</p>
      <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/client?${new URLSearchParams({ organizationId: accepted.organizationId })}`}>{c.dashboard}</Link></div> : <>
      {opened.status !== "opened" ? <form action={open}>{hidden}<Button disabled={pendingOpen} type="submit" className="min-h-11">{pendingOpen ? c.pending : c.open}</Button></form> : null}
      {opened.status === "opened" ? <>
        <p><strong>{c.from}</strong> {opened.invitation.provider_name}</p>
        {opened.invitation.delivery_mode === "NON_CONTRACTUAL_DEMO" ? <p role="note" className="rounded-md border p-3">{c.demo}</p> : null}
        {opened.invitation.status === "REGISTERED" ? <p role="status">{c.already}</p> : opened.invitation.organizations.length ? <form action={accept} className="space-y-4">{hidden}<input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <label className="grid gap-2" htmlFor={`${id}-organization`}>{c.select}<select className="min-h-11 max-w-full rounded-md border bg-background px-3" id={`${id}-organization`} name="organizationId" required>{opened.invitation.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label className="flex items-start gap-3"><input type="checkbox" name="confirmed" value="yes" required className="mt-1 size-5 shrink-0" /><span>{c.confirm}</span></label>
          <Button type="submit" disabled={pendingAccept} className="min-h-11">{pendingAccept ? c.pending : c.accept}</Button>
        </form> : <div className="space-y-3"><p>{c.empty}</p><Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/organisation?${new URLSearchParams({ role: "client", next: returnTo })}`}>{c.passport}</Link></div>}
      </> : null}
      <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/securite/compte?next=${encodeURIComponent(returnTo)}`}>{c.security}</Link>
      {error ? <p role="alert">{c.errors[error.reason]}</p> : null}
    </>}
  </section>;
}

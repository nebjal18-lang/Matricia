import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, ChevronRight, CreditCard, FileText, Gift, Hourglass, Info, Lightbulb, Package, ReceiptText, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";
import "@/modules/client/ui/client-documents-messages-finances.css";

const copy = {
  fr: {
    invoices: "Voir mes factures", missions: "Voir mes missions", subscription: "Voir mon abonnement",
    subscriptionTitle: "Abonnement", subscriptionLead: "Votre formule, son échéance et ses paiements.",
    options: "Vos options",
    items: {
      receipts: ["Confirmer un encaissement", "Vérifier un règlement déclaré par un prestataire"],
      group: ["Voir les achats groupés", "Rejoindre un achat à plusieurs entreprises"],
      credits: ["Consulter mes crédits", "Solde et mouvements"],
      rewards: ["Récompenses et parrainage", "Suivre vos avantages"],
    },
    questionTitle: "Vous avez une question ?",
    question: "Écrivez au prestataire depuis",
    messages: "Messages",
    or: "ou",
    contact: "contactez Matricia",
  },
  ar: {
    invoices: "عرض فواتيري", missions: "عرض مهامي", subscription: "عرض اشتراكي",
    subscriptionTitle: "الاشتراك", subscriptionLead: "باقتكم وأجلها ومدفوعاتها.",
    options: "خياراتكم",
    items: {
      receipts: ["تأكيد تحصيل", "التحقق من تسوية صرّح بها مقدم خدمة"],
      group: ["عرض المشتريات الجماعية", "الانضمام إلى شراء بين عدة مؤسسات"],
      credits: ["الاطلاع على رصيدي", "الرصيد والحركات"],
      rewards: ["المكافآت والإحالة", "متابعة امتيازاتكم"],
    },
    questionTitle: "هل لديكم سؤال؟",
    question: "راسلوا مقدم الخدمة من",
    messages: "الرسائل",
    or: "أو",
    contact: "تواصلوا مع ماتريسيا",
  },
} as const;

export function FinancesBoard({ locale, query, children }: { locale: Locale; query: string; organizationName?: string | null; children?: ReactNode }) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const lanes = [
    { id: "matricia", tone: "violet", Icon: ReceiptText, title: c.invoices, lead: c.invoiceLead, href: "#documents-commerciaux", action: t.invoices },
    { id: "provider", tone: "coral", Icon: Hourglass, title: c.payments, lead: c.paymentLead, href: `/${locale}/client/missions${query}`, action: t.missions },
    { id: "subscription", tone: "mint", Icon: CreditCard, title: t.subscriptionTitle, lead: t.subscriptionLead, href: `/${locale}/client/abonnement${query}`, action: t.subscription },
  ] as const;
  // Features frozen at launch answer 404: they are not offered here.
  const options = ([
    { id: "receipts", tone: "coral", Icon: FileText, href: "finances/encaissements-prestataire" },
    { id: "group", tone: "violet", Icon: Package, href: "achats-groupes" },
    { id: "credits", tone: "mint", Icon: CreditCard, href: "credits", feature: "CREDITS" },
    { id: "rewards", tone: "sky", Icon: Gift, href: "recompenses", feature: "REWARDS" },
  ] as const).filter((option) => !("feature" in option) || isLaunchFeatureOpen(option.feature));
  return (
    <main className="client-page client-rq client-fi">
      <section className="client-rq-kpis" aria-label={c.finTitle}>
        {lanes.map(({ id, tone, Icon, title, lead, href, action }) => (
          <article key={id} className="client-card client-fi-lane" data-finance={id} data-tone={tone}>
            <span className="client-rq-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
            <div><h2>{title}</h2><p>{lead}</p><HashAwareLink href={href} className="client-kpi-cta" data-tone={tone}>{action}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></HashAwareLink></div>
          </article>
        ))}
      </section>
      <div className="client-fi-layout">
        <div className="client-fi-main">{children}</div>
        <aside className="client-dc-side">
          <section className="client-card client-pj-card" aria-labelledby="finances-comprendre">
            <header><span className="client-rq-icon" data-tone="sky" aria-hidden><Lightbulb className="size-5" /></span><div><h2 id="finances-comprendre">{c.understand}</h2></div></header>
            <p className="client-fi-text">{c.understandLead}</p>
            <p className="client-dc-info"><Info className="size-4" aria-hidden />{c.understandNote}</p>
            <p className="client-fi-text"><strong>{t.questionTitle}</strong> {t.question} <Link href={`/${locale}/messagerie${query}`}>{t.messages}</Link> {t.or} <Link href={`/${locale}/contact${query}`}>{t.contact}</Link>.</p>
          </section>
          <section className="client-card client-pj-card" aria-labelledby="finances-options">
            <header><span className="client-rq-icon" aria-hidden><Settings className="size-5" /></span><div><h2 id="finances-options">{t.options}</h2></div></header>
            <ul className="client-fi-options">
              {options.map(({ id, tone, Icon, href }) => <li key={id}><Link href={`/${locale}/client/${href}${query}`}><span className="client-rq-icon" data-shape="square" data-tone={tone} aria-hidden><Icon className="size-5" /></span><span><strong>{t.items[id][0]}</strong><small>{t.items[id][1]}</small></span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>)}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}

import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatIban, formatRib, type MatriciaTransferDetails } from "@/modules/shared/lib/platform-configuration/bank-details";

const copy = {
  fr: {
    title: "Régler Matricia par virement",
    holder: "Titulaire du compte",
    bank: "Banque",
    rib: "RIB",
    iban: "IBAN",
    reference: "Indiquez le numéro de la facture comme référence du virement : il permet de rapprocher votre paiement. Enregistrez ensuite le règlement avec sa preuve dans Facturation.",
    notPublished: "Les coordonnées bancaires de Matricia ne sont pas encore publiées. Contactez l'équipe finance avant de payer.",
  },
  ar: {
    title: "تسديد مستحقات ماتريسيا بتحويل بنكي",
    holder: "صاحب الحساب",
    bank: "البنك",
    rib: "الهوية البنكية (RIB)",
    iban: "IBAN",
    reference: "اذكروا رقم الفاتورة كمرجع للتحويل حتى تتم مطابقة أدائكم. ثم سجّلوا الأداء مع الإثبات في صفحة الفوترة.",
    notPublished: "لم تُنشر بعد المعطيات البنكية لماتريسيا. تواصلوا مع الفريق المالي قبل الأداء.",
  },
} as const;

/** Les nombres restent de gauche à droite, même dans une page arabe. */
function Value({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium" dir="auto">{value}</dd>
    </div>
  );
}

function Digits({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-all font-mono font-medium tabular-nums" dir="ltr" style={{ unicodeBidi: "isolate" }}>{value}</dd>
    </div>
  );
}

export function MatriciaTransferDetailsCard({ locale, details }: { locale: Locale; details: MatriciaTransferDetails | null }) {
  const c = copy[locale];
  return (
    <section aria-labelledby="matricia-transfer-title" className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6" data-testid="matricia-transfer-details">
      <h2 id="matricia-transfer-title" className="text-lg font-semibold">{c.title}</h2>
      {details ? (
        <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <Value label={c.holder} value={details.holder} />
            <Value label={c.bank} value={details.bankName} />
            <Digits label={c.rib} value={formatRib(details.rib)} />
            {details.iban ? <Digits label={c.iban} value={formatIban(details.iban)} /> : null}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{c.reference}</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{c.notPublished}</p>
      )}
    </section>
  );
}

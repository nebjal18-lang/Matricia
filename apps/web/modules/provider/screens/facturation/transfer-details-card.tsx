import { Landmark } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatIban,formatRib,type MatriciaTransferDetails } from "@/modules/shared/lib/platform-configuration/bank-details";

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
    <div>
      <dt>{label}</dt>
      <dd dir="auto">{value}</dd>
    </div>
  );
}

function Digits({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="break-all font-mono font-medium tabular-nums" dir="ltr" style={{ unicodeBidi: "isolate" }}>{value}</dd>
    </div>
  );
}

export function MatriciaTransferDetailsCard({ locale, details }: { locale: Locale; details: MatriciaTransferDetails | null }) {
  const c = copy[locale];
  return (
    <section aria-labelledby="matricia-transfer-title" className="client-card" data-testid="matricia-transfer-details">
      <WorkspaceHeading id="matricia-transfer-title" Icon={Landmark} tone="mint" title={c.title} detail={details ? c.reference : c.notPublished} />
      {details ? (
        <dl className="ws-lines">
            <Value label={c.holder} value={details.holder} />
            <Value label={c.bank} value={details.bankName} />
            <Digits label={c.rib} value={formatRib(details.rib)} />
            {details.iban ? <Digits label={c.iban} value={formatIban(details.iban)} /> : null}
        </dl>
      ) : null}
    </section>
  );
}

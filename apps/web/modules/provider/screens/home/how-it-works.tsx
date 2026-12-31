import { CircleHelp } from "lucide-react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type ProviderHowItWorksTopic = "mission" | "amendment" | "dispute" | "partnerContract";

/** Contractual rules restated in plain language (Gold Master §4 rules 28–33, MAT-FUNC-022 to 026, 058, 060). */
const content: Record<ProviderHowItWorksTopic, { fr: { title: string; steps: string[] }; ar: { title: string; steps: string[] } }> = {
  mission: {
    fr: { title: "Comment se déroule une mission ?", steps: [
      "Le contrat reprend la demande, votre devis, les livrables, les critères de réception et les délais.",
      "Pour chaque jalon, déposez le livrable avec les preuves exigées pour ce service.",
      "Le client valide critère par critère. Un critère refusé indique quoi corriger : corrigez-le, puis redéposez.",
      "Une fois la mission réceptionnée, facturez votre client puis déclarez l’encaissement dans Facturation.",
    ] },
    ar: { title: "كيف تجري المهمة؟", steps: [
      "يتضمن العقد الطلب وعرضكم والتسليمات ومعايير الاستلام والآجال.",
      "لكل مرحلة، أودعوا التسليم مع الإثباتات المطلوبة لهذه الخدمة.",
      "يصادق العميل معيارا بمعيار. المعيار المرفوض يبين ما يجب تصحيحه: صححوه ثم أعيدوا الإيداع.",
      "بعد استلام المهمة، فوتروا عميلكم ثم صرحوا بالتحصيل في «المال».",
    ] },
  },
  amendment: {
    fr: { title: "Le client demande un travail en plus ?", steps: [
      "Une demande supplémentaire n’est jamais une faute de votre part.",
      "Elle passe par un avenant (prix, délai, livrables) ou par un nouveau devis.",
      "Ne réalisez pas le travail en plus avant que l’avenant soit accepté.",
    ] },
    ar: { title: "يطلب العميل عملا إضافيا؟", steps: [
      "الطلب الإضافي ليس أبدا خطأ من جهتكم.",
      "يمر عبر ملحق (السعر، الأجل، التسليمات) أو عرض جديد.",
      "لا تنجزوا العمل الإضافي قبل قبول الملحق.",
    ] },
  },
  dispute: {
    fr: { title: "Comment se passe un litige ?", steps: [
      "Un signalement du client déclenche d’abord un avertissement, pas une sanction.",
      "La procédure est contradictoire : vous répondez avec vos preuves avant la date indiquée sur le litige.",
      "Matricia décide sur la base du contrat signé.",
      "Si la non-conformité est confirmée : vous payez la pénalité prévue au contrat, la commission Matricia reste due, et la mission est réaffectée.",
    ] },
    ar: { title: "كيف يجري النزاع؟", steps: [
      "يؤدي تبليغ العميل أولا إلى إنذار وليس إلى عقوبة.",
      "المسطرة حضورية: تردون بإثباتاتكم قبل التاريخ المحدد في النزاع.",
      "تقرر ماتريسيا بناء على العقد الموقع.",
      "إذا تأكد عدم المطابقة: تؤدون الغرامة المنصوص عليها، وتبقى عمولة ماتريسيا مستحقة، وتسند المهمة لغيركم.",
    ] },
  },
  partnerContract: {
    fr: { title: "Comment signer le contrat partenaire ?", steps: [
      "Le contrat fixe la commission, les délais de paiement et les règles avec Matricia.",
      "Demandez la signature avec le bouton ci-dessus : Matricia vous envoie le contrat à signer.",
      "Déposez ensuite le contrat signé ici. Matricia le vérifie.",
      "Tant qu’il n’est pas signé, vous ne recevez pas de nouvelles demandes ; vos missions en cours continuent.",
    ] },
    ar: { title: "كيف توقعون عقد الشراكة؟", steps: [
      "يحدد العقد العمولة وآجال الأداء والقواعد مع ماتريسيا.",
      "اطلبوا التوقيع بالزر أعلاه: ترسل لكم ماتريسيا العقد للتوقيع.",
      "أودعوا بعد ذلك العقد الموقع هنا. تتحقق منه ماتريسيا.",
      "ما دام غير موقع، لا تصلكم طلبات جديدة؛ وتستمر مهامكم الجارية.",
    ] },
  },
};

export function ProviderHowItWorks({ topic, locale, open = false }: { topic: ProviderHowItWorksTopic; locale: Locale; open?: boolean }) {
  const copy = content[topic][locale === "ar" ? "ar" : "fr"];
  return (
    <WorkspaceDisclosure Icon={CircleHelp} tone="peach" title={copy.title} open={open}>
      <ol className="ws-steps">{copy.steps.map((step) => <li key={step}>{step}</li>)}</ol>
    </WorkspaceDisclosure>
  );
}

import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getDisputeMessages, type DisputeMessages } from "@/modules/client/screens/litiges/messages";

const fr = {
  title: "Incidents et litiges",
  intro: "Répondez aux dossiers ouverts par vos clients sur vos missions. Un médiateur Matricia accompagne chaque dossier.",
  empty: "Aucun litige en cours. Si un client signale un problème sur une mission, le dossier apparaît ici et vous pouvez y répondre. Pour signaler vous-même un problème, écrivez à Matricia depuis vos messages.",
} as const;

const ar = {
  title: "الحوادث والنزاعات",
  intro: "ردّوا على الملفات التي يفتحها عملاؤكم بخصوص مهامكم. يرافق وسيط من ماتريسيا كل ملف.",
  empty: "لا يوجد نزاع جارٍ. إذا أبلغ عميل عن مشكلة في مهمة، يظهر الملف هنا ويمكنكم الرد عليه. للإبلاغ بأنفسكم عن مشكلة، راسلوا ماتريسيا من رسائلكم.",
} as const;

export function getProviderDisputeMessages(locale: Locale): DisputeMessages & { title: string; intro: string } {
  return { ...getDisputeMessages(locale), ...(locale === "ar" ? ar : fr) };
}

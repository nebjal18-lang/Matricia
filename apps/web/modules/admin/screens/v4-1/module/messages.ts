import type { AdminV41Module } from "@/modules/admin/data/v41/model";

type ModuleWords = { name: string; open: string; exceptions: string };
type Messages = {
  title: string; intro: string; unavailable: string; forbidden: string; retry: string; open: string; toHandle: string; outOf: string;
  proofs: string; subjects: string; subjectsLead: string; needsAction: string; fine: string; openPage: string; modules: Record<AdminV41Module, ModuleWords>;
};

const fr: Messages = {
  title: "Suivi interne",
  intro: "Ce qui bloque dans la maison, sujet par sujet, et où le régler.",
  unavailable: "Ces chiffres ne s’affichent pas pour le moment.",
  forbidden: "Votre rôle ne permet pas cet accès.",
  retry: "Réessayer",
  open: "Dossiers en cours",
  toHandle: "Sujets à traiter",
  outOf: "sur",
  proofs: "Preuves officielles validées",
  subjects: "Tous les sujets",
  subjectsLead: "Les sujets à traiter sont en premier.",
  needsAction: "À traiter",
  fine: "Rien à faire",
  openPage: "Ouvrir la page",
  modules: {
    procurement: { name: "Achats internes", open: "Demandes d’achat en cours", exceptions: "Factures à payer ou contestées" },
    supplier_ap: { name: "Fournisseurs de Matricia", open: "Factures reçues", exceptions: "Paiements échoués" },
    own_payments: { name: "Paiements reçus", open: "Paiements contestés", exceptions: "Écarts avec la banque" },
    treasury: { name: "Trésorerie", open: "Prévisions enregistrées", exceptions: "Prévisions négatives" },
    finops: { name: "Coûts de l’IA", open: "Utilisations comptées", exceptions: "Alertes de budget" },
    margins: { name: "Résultat des Boxes", open: "Boxes calculées", exceptions: "Boxes à perte" },
    signature: { name: "Signature électronique", open: "Signatures en cours", exceptions: "Refusées, expirées ou échouées" },
    privacy: { name: "Données personnelles", open: "Demandes de personnes", exceptions: "Transferts à régulariser" },
    third_parties: { name: "Outils externes", open: "Alertes en cours", exceptions: "Outils sans contrat ou contrôle" },
    incidents: { name: "Incidents de sécurité", open: "Incidents ouverts", exceptions: "Incidents graves" },
    operations: { name: "Tâches automatiques", open: "Tâches en attente", exceptions: "Tâches bloquées" },
    contracts_disputes: { name: "Contrats et litiges", open: "Obligations suivies", exceptions: "Conflits d’intérêts déclarés" },
    catalog_marketing: { name: "Catalogue et marketing", open: "Contenus à relire", exceptions: "Arrêts de publication" },
  },
};
const ar: Messages = {
  title: "المتابعة الداخلية",
  intro: "ما يتعطل داخلياً، موضوعاً بموضوع، وأين يُعالج.",
  unavailable: "تعذر عرض هذه الأرقام حالياً.",
  forbidden: "دورك لا يسمح بهذا الوصول.",
  retry: "إعادة المحاولة",
  open: "ملفات جارية",
  toHandle: "مواضيع للمعالجة",
  outOf: "من أصل",
  proofs: "أدلة رسمية معتمدة",
  subjects: "كل المواضيع",
  subjectsLead: "المواضيع التي تحتاج معالجة أولاً.",
  needsAction: "للمعالجة",
  fine: "لا شيء مطلوب",
  openPage: "فتح الصفحة",
  modules: {
    procurement: { name: "المشتريات الداخلية", open: "طلبات شراء جارية", exceptions: "فواتير للأداء أو متنازع عليها" },
    supplier_ap: { name: "موردو ماتريسيا", open: "فواتير مستلمة", exceptions: "مدفوعات فاشلة" },
    own_payments: { name: "المدفوعات المستلمة", open: "مدفوعات متنازع عليها", exceptions: "فروق مع البنك" },
    treasury: { name: "الخزينة", open: "توقعات مسجلة", exceptions: "توقعات سالبة" },
    finops: { name: "تكاليف الذكاء الاصطناعي", open: "استعمالات محسوبة", exceptions: "تنبيهات الميزانية" },
    margins: { name: "نتيجة الصناديق", open: "صناديق محسوبة", exceptions: "صناديق خاسرة" },
    signature: { name: "التوقيع الإلكتروني", open: "توقيعات جارية", exceptions: "مرفوضة أو منتهية أو فاشلة" },
    privacy: { name: "البيانات الشخصية", open: "طلبات الأشخاص", exceptions: "تحويلات للتسوية" },
    third_parties: { name: "الأدوات الخارجية", open: "تنبيهات جارية", exceptions: "أدوات دون عقد أو مراقبة" },
    incidents: { name: "حوادث الأمان", open: "حوادث مفتوحة", exceptions: "حوادث خطيرة" },
    operations: { name: "المهام الآلية", open: "مهام في الانتظار", exceptions: "مهام متوقفة" },
    contracts_disputes: { name: "العقود والنزاعات", open: "التزامات متابعة", exceptions: "تضارب مصالح مصرح به" },
    catalog_marketing: { name: "الكتالوج والتسويق", open: "محتويات للمراجعة", exceptions: "عمليات إيقاف النشر" },
  },
};
export function getAdminV41Messages(locale: "fr" | "ar") {
  return locale === "ar" ? ar : fr;
}

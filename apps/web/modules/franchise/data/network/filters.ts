import type { PersonRow } from "../spaces/demo";
import { renewalCivilDate } from "../spaces/calendar";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
export type FranchiseNetworkFilters={service?:string;status?:string;capacity?:string;zone?:string;docs?:string};
const picked=(value:string|undefined)=>Boolean(value&&value!=="all");
function documentState(document:NonNullable<PersonRow["dossier"]>["documents"][number],today:string){return document.expiresOn&&document.expiresOn<today?"EXPIRED":document.status;}
export function networkFilterOptions(rows:PersonRow[],today=renewalCivilDate(new Date().toISOString())!){
 const unique=(values:string[])=>[...new Set(values)].sort();
 return{services:unique(rows.flatMap(row=>row.dossier?.qualifications.map(q=>q.serviceCode)??[])),statuses:unique(rows.map(row=>row.dossier?.status??row.stage)),capacities:unique(rows.flatMap(row=>row.dossier?.capacities.map(c=>c.status)??[])),zones:unique(rows.flatMap(row=>row.dossier?.regions??[])),documents:unique(rows.flatMap(row=>row.dossier?.documents.length?row.dossier.documents.map(d=>documentState(d,today)):["NONE"]))};
}
export function matchesFranchiseNetwork(row:PersonRow,filters:FranchiseNetworkFilters,today=renewalCivilDate(new Date().toISOString())!){
 if(picked(filters.service)&&!row.dossier?.qualifications.some(q=>q.serviceCode===filters.service))return false;
 if(picked(filters.status)&&(row.dossier?.status??row.stage)!==filters.status)return false;
 if(picked(filters.capacity)&&!row.dossier?.capacities.some(c=>c.status===filters.capacity))return false;
 if(picked(filters.zone)&&!row.dossier?.regions.includes(filters.zone!))return false;
 if(picked(filters.docs)){
  const documents=row.dossier?.documents??[];
  if(filters.docs==="NONE"?documents.length>0:!documents.some(d=>documentState(d,today)===filters.docs))return false;
 }
 return true;
}
export function networkStateLabel(code:string,locale:Locale){
 if(!/^[A-Z][A-Z0-9_]*$/u.test(code))return code;
 const labels:Record<string,[string,string]>={RECOMMENDATION:["Recommandation","توصية"],OPPORTUNITY:["Opportunité","فرصة"],ANOMALY:["Anomalie","خلل"],RISK:["Risque","خطر"],INFO:["Information","معلومة"],MINOR:["Mineure","بسيطة"],IMPORTANT:["Importante","مهمة"],CONTRACTUAL:["Contractuel","تعاقدي"],NON_CONTRACTUAL_DEMO:["Démonstration, sans contrat","عرض توضيحي بدون عقد"],NOT_REQUESTED:["Non demandée","لم يطلب"],PROFILE_INCOMPLETE:["Profil à compléter","الملف يحتاج إلى استكمال"],DRAFT:["Brouillon","مسودة"],UNDER_REVIEW:["En cours de vérification","قيد التحقق"],QUALIFICATION_IN_PROGRESS:["Qualifications en cours","التأهيلات قيد التقدم"],PARTIALLY_QUALIFIED:["Partiellement qualifié","مؤهل جزئيا"],DECIDED:["Décidée","صدر القرار"],WITHDRAWN:["Demande retirée","تم سحب الطلب"],SUPERSEDED:["Version remplacée","تم استبدال النسخة"],TERMINATED:["Relation terminée","انتهت العلاقة"],FINANCIAL_RESTRICTED:["Restriction financière","تقييد مالي"],QUALITY_RESTRICTED:["Restriction qualité","تقييد جودة"],COMPLIANCE_RESTRICTED:["Restriction conformité","تقييد امتثال"],PAUSED:["En pause","متوقف مؤقتا"],NOT_DECLARED:["Non déclarée","غير مصرح بها"],NOT_SIGNED:["Non signé","غير موقع"],SIGNED:["Signé","موقع"],INVALID:["Invalide","غير صالح"],ACTIVE:["Actif","نشط"],OPEN:["Ouvert","مفتوح"],RESOLVED:["Résolu","تمت المعالجة"],ACKNOWLEDGED:["Pris en compte","تم الإقرار"],PROPOSED:["Proposé","مقترح"],COMPLETED:["Terminé","مكتمل"],CANCELLED:["Annulé","ملغى"],HIGH:["Élevée","مرتفعة"],CRITICAL:["Critique","حرجة"],WARNING:["Avertissement","تحذير"],PENDING:["En attente","قيد الانتظار"],PENDING_REVIEW:["En cours de revue","قيد المراجعة"],APPROVED:["Approuvé","معتمد"],VERIFIED:["Vérifié","موثق"],VALID:["Valide","صالح"],CLEAN:["Contrôle du fichier réussi","تم فحص الملف"],CONDITIONAL:["Sous conditions","بشروط"],INFO_REQUIRED:["Informations requises","معلومات مطلوبة"],INFORMATION_REQUIRED:["Informations requises","معلومات مطلوبة"],REJECTED:["Refusé","مرفوض"],SUSPENDED:["Suspendu","موقوف"],EXPIRED:["Expiré","منتهي الصلاحية"],SUBMITTED:["Déposé","مودع"],AVAILABLE:["Disponible","متاح"],LIMITED:["Capacité limitée","قدرة محدودة"],FULL:["Capacité complète","القدرة ممتلئة"],UNAVAILABLE:["Indisponible","غير متاح"],NONE:["Aucun document déposé","لم تودع وثائق"],SENT:["Prospect enregistré","تم تسجيل العميل المحتمل"],OPENED:["Prospect ouvert","تم فتح العميل المحتمل"],REGISTERED:["Inscription enregistrée","تم التسجيل"],PROFILE_STARTED:["Dossier ouvert","ملف مفتوح"],CONTRACT_SIGNED:["Contrat signé","عقد موقع"],INACTIVE:["Inactif","غير نشط"],
  PUBLISHED:["Publié","منشور"],PUBLISHING:["Publication en cours","قيد النشر"],IN_REVIEW:["En revue","قيد المراجعة"],IN_PROGRESS:["En cours","قيد التنفيذ"],CONTRACTED:["Contrat signé","تم توقيع العقد"],CONTRACT_PENDING:["Contrat à signer","عقد بانتظار التوقيع"],MATCHING:["Recherche de prestataires","البحث عن مقدمي الخدمات"],READY:["Prêt","جاهز"],RFQ_OPEN:["Consultation ouverte","الاستشارة مفتوحة"],QUOTES_RECEIVED:["Devis reçus","تم استلام العروض"],PROVIDER_SELECTED:["Prestataire choisi","تم اختيار مقدم الخدمة"],NO_PROVIDER_AVAILABLE:["Aucun prestataire disponible","لا يوجد مقدم خدمة متاح"],SELECTED:["Retenu","مختار"],NOT_SELECTED:["Non retenu","غير مختار"],ACCEPTED:["Accepté","مقبول"],DECLINED:["Décliné","مرفوض"],CLOSED:["Clos","مغلق"],ARCHIVED:["Archivé","مؤرشف"],RETIRED:["Retiré","مسحوب"],REVOKED:["Révoqué","ملغى"],INVITED:["Invité","مدعو"],VIEWED:["Consulté","تمت المعاينة"],RECEIVED:["Reçu","مستلم"],REVISED:["Révisé","منقح"],REVISION_REQUESTED:["Révision demandée","طُلبت مراجعة"],AMENDED:["Modifié par avenant","معدل بملحق"],ABANDONED:["Abandonné","متروك"],AWAITING_CLIENT_APPROVAL:["Accord du client attendu","بانتظار موافقة العميل"],CLIENT_REVIEW:["Examen par le client","قيد مراجعة العميل"],PENDING_APPROVAL:["Validation attendue","بانتظار المصادقة"],PENDING_SIGNATURE:["Signature attendue","بانتظار التوقيع"],ACCEPTANCE_IN_PROGRESS:["Réception en cours","الاستلام قيد التنفيذ"],DELIVERY_SUBMITTED:["Livraison déposée","تم إيداع التسليم"],FULFILLED:["Réalisé","منجز"],ACHIEVED:["Atteint","محقق"],ACTIVATED:["Activé","مفعل"],PLANNED:["Planifié","مخطط"],SCHEDULED:["Programmé","مبرمج"],QUEUED:["En file d’attente","في الانتظار"],APPROVE:["Approbation","موافقة"],REJECT:["Refus","رفض"],COMMENT:["Commentaire","تعليق"],MONITOR:["À surveiller","للمتابعة"],NO_ISSUE:["Aucun problème","لا توجد مشكلة"],CORRECTIVE_PLAN_REQUIRED:["Plan correctif demandé","مطلوب خطة تصحيحية"],HUMAN_REVIEW_REQUIRED:["Revue humaine demandée","مطلوبة مراجعة بشرية"],CENTRAL_REVIEW:["Revue par Matricia","مراجعة ماتريسيا"],FRANCHISE_REVIEW:["Revue par la franchise","مراجعة الامتياز"],COMPANY_REVIEW:["Examen de l’entreprise","دراسة المؤسسة"],DOCUMENT_REVIEW:["Examen des documents","دراسة الوثائق"],ENTRY_FEE_SETUP:["Droit d’entrée à fixer","تحديد رسم الدخول"],LIBRARY_ASSIGNED:["Bibliothèque attribuée","تم إسناد المكتبة"],CONFLICT_DECLARED:["Conflit d’intérêts déclaré","تم التصريح بتضارب مصالح"],NO_CONFLICT_DECLARED:["Aucun conflit déclaré","لا تضارب مصرح به"],RECUSED:["Récusé","متنح"],WAIVED:["Dispensé","معفى"],ACCRUAL:["Part acquise","حصة مكتسبة"],ADJUSTMENT:["Ajustement","تسوية"],COMMISSION:["Commission","عمولة"],PAYMENT:["Paiement","أداء"],PAYOUT:["Versement","تحويل"],REVERSAL:["Annulation d’écriture","إلغاء قيد"],WITHHOLDING:["Retenue","اقتطاع"],REVENUE_WITHHOLDING:["Retenue sur revenus","اقتطاع من الإيرادات"],ENTRY_FEE_WITHHOLDING:["Retenue du droit d’entrée","اقتطاع رسم الدخول"],PROFIT_CLOSURE:["Clôture du bénéfice","إقفال الأرباح"],PAID:["Payé","مؤدى"],OVERDUE:["En retard","متأخر"],DAILY:["Quotidien","يومي"],MONTHLY:["Mensuel","شهري"],QUARTERLY:["Trimestriel","فصلي"],FAILED:["Échec","فشل"],RETRY:["Nouvel essai prévu","إعادة محاولة مبرمجة"],SUCCEEDED:["Réussi","ناجح"],NOTIFIED:["Notifié","تم الإشعار"],DISCARDED:["Écarté","مستبعد"],BLOCKED:["Bloqué","محظور"],DONE:["Terminé","مكتمل"],NON_CONFORMING:["Non conforme","غير مطابق"],LOW:["Faible","منخفضة"],MEDIUM:["Moyenne","متوسطة"],ESSENTIAL:["Essentielle","أساسية"],IMPORTED:["Importé","مستورد"],IMPORTING:["Import en cours","قيد الاستيراد"],VALIDATING:["Vérification en cours","قيد التحقق"],TEMPLATE:["Modèle","نموذج"],PROGRESS:["Avancement","تقدم"],DUE:["À payer","مستحق"],FREE:["Gratuit","مجاني"],WAIVER:["Dispense","إعفاء"]};
 return labels[code]?.[locale==="ar"?1:0]??`${locale==="ar"?"حالة غير مترجمة":"État non traduit"} (${code})`;
}
const POSITIVE_STATES=new Set(["ACTIVE","APPROVED","VERIFIED","PUBLISHED","COMPLETED","DONE","RESOLVED","CLOSED","VALID","PAID","SIGNED"]);
const ALERT_STATES=new Set(["REJECTED","SUSPENDED","TERMINATED","EXPIRED","OVERDUE","FAILED","CANCELLED","BLOCKED","CRITICAL","LATE","NON_CONFORMING"]);
/**
 * Badge colour from the state itself: green when settled, red only when something is wrong, blue otherwise.
 * (« Actif » used to be red and « Ouvert » red or blue depending on the row.)
 */
export function networkStateTone(code:string):"mint"|"peach"|"sky"{
 if(POSITIVE_STATES.has(code))return"mint";
 if(ALERT_STATES.has(code)||code.endsWith("_RESTRICTED"))return"peach";
 return"sky";
}
/** Statuts de dossier prestataire qui traduisent une décision de qualification rendue. */
const DECIDED_PROVIDER_STATUSES=new Set(["APPROVED","VERIFIED","PARTIALLY_QUALIFIED","CONDITIONAL","DECIDED","REJECTED","SUSPENDED","TERMINATED","FINANCIAL_RESTRICTED","QUALITY_RESTRICTED","COMPLIANCE_RESTRICTED"]);
export type ProviderFolderStatus={label:string;tone:"mint"|"peach"|"violet"|"sky";decided:boolean};
/**
 * Statut unique d’un dossier du réseau. L’étape du parcours prospect (ex. « VERIFIED » = compte vérifié)
 * n’est jamais présentée comme une décision de qualification : seule l’organisation reliée porte ce statut.
 */
export function providerFolderStatus(row:Pick<PersonRow,"linkedOrganizationId"|"dossier">,locale:Locale):ProviderFolderStatus{
 if(!row.linkedOrganizationId||!row.dossier)return{label:locale==="ar"?"عميل محتمل غير مرتبط":"Prospect non relié",tone:"violet",decided:false};
 const status=row.dossier.status;
 const decided=DECIDED_PROVIDER_STATUSES.has(status);
 const tone=status==="APPROVED"||status==="VERIFIED"?"mint":status==="PARTIALLY_QUALIFIED"||status==="CONDITIONAL"||status.endsWith("_RESTRICTED")||status==="REJECTED"||status==="SUSPENDED"||status==="TERMINATED"?"peach":"sky";
 return{label:networkStateLabel(status,locale),tone,decided};
}

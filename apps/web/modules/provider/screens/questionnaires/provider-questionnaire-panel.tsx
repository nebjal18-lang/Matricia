"use client";
import {QuestionnairePanel} from "@/modules/client/screens/questionnaires/questionnaire-panel";
import {getQuestionnaireMessages} from "@/modules/client/screens/questionnaires/messages";
import type {QuestionnaireDashboard} from "@/modules/shared/lib/questionnaire-sessions/model";
import type {CommandIdentity} from "@/modules/shared/lib/questionnaire-sessions/contracts";
import {startQuestionnaireAction,saveQuestionnaireAnswerAction,submitQuestionnaireAction}from"./actions";

/** Qualification questionnaire, embedded in the qualification page. */
export function ProviderQuestionnairePanel({locale,dashboard,canEdit,identities}:{locale:"fr"|"ar";dashboard:QuestionnaireDashboard;canEdit:boolean;identities:{start:CommandIdentity;submit:CommandIdentity;answers:Record<string,CommandIdentity>}}){
 const noneRequired=locale==="ar"?"لا يوجد استبيان مطلوب لخدماتكم حالياً.":"Aucun questionnaire requis pour vos services à ce jour.";
 if(dashboard.questionnaires.length===0&&dashboard.sessions.length===0&&dashboard.selected===null)return <p role="status" className="provider-questionnaire-none">{noneRequired}</p>;
 const original=getQuestionnaireMessages(locale),messages={...original,noCompanySite:locale==="ar"?"يتعلق الاستبيان بمؤسستكم المقدمة للخدمات.":"Ce questionnaire concerne votre entreprise sous-traitante.",bounds:locale==="ar"?"يتجاوز هذا الاستبيان حد 100 سؤال لكل جلسة.":"Ce questionnaire dépasse la limite de 100 questions par session.",selectOrg:locale==="ar"?"اختاروا مؤسسة مقدم الخدمات المعنية.":"Choisissez l’organisation sous-traitante concernée.",availableEmpty:locale==="ar"?"لا يوجد استبيان تأهيل منشور للخدمات المطلوبة. إكمال الملف مجدداً لا يحلّ ذلك: فريق المرجع في Matricia يجب أن ينشر الاستبيان قبل أن تتمكنوا من تعبئته.":"Aucun questionnaire de qualification publié pour les services demandés. Remplir à nouveau le profil ne résout pas ce cas : l’équipe référentiel Matricia doit publier le questionnaire avant que vous puissiez le compléter.",noOrg:locale==="ar"?"لا توجد مؤسسة مقدم خدمات مخولة.":"Aucune organisation Sous-traitant autorisée."};
 return <QuestionnairePanel locale={locale}dashboard={dashboard}messages={messages}identities={identities}runtime={{basePath:`/${locale}/sous-traitant/qualification`,canEdit,actions:{start:startQuestionnaireAction,save:saveQuestionnaireAnswerAction,submit:submitQuestionnaireAction}}}/>;
}

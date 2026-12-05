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
 const original=getQuestionnaireMessages(locale),messages={...original,noCompanySite:locale==="ar"?"يتعلق الاستبيان بمؤسستكم.":"Ce questionnaire concerne votre entreprise.",bounds:locale==="ar"?"يتجاوز هذا الاستبيان حد 100 سؤال لكل جلسة.":"Ce questionnaire dépasse la limite de 100 questions par session.",selectOrg:locale==="ar"?"اختاروا المؤسسة المعنية.":"Choisissez l’entreprise concernée.",availableEmpty:noneRequired,noOrg:locale==="ar"?"لا توجد مؤسسة مرتبطة بحسابكم.":"Aucune entreprise n’est rattachée à votre compte."};
 return <QuestionnairePanel locale={locale}dashboard={dashboard}messages={messages}identities={identities}runtime={{basePath:`/${locale}/sous-traitant/qualification`,canEdit,actions:{start:startQuestionnaireAction,save:saveQuestionnaireAnswerAction,submit:submitQuestionnaireAction}}}/>;
}

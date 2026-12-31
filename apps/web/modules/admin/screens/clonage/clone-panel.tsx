"use client";
import { useActionState,useId,useState,type ReactNode } from "react";
import { FileStack,ListChecks,ScrollText } from "lucide-react";
import { withoutAdminLabContent } from "@/modules/admin/data/spaces/selectable-organizations";
import { codeFromName } from "@/modules/shared/lib/format/code-from-name";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { cloneChecklist,cloneClauses,cloneQuestionnaire,type State } from "./actions";

type Choice = { value: string; label: string; scope?: string };
export type CloneChoices = { questionnaires: Choice[]; releases: Choice[]; contracts: Choice[]; clauseSets: Choice[]; checklists: Choice[]; services: Choice[]; organizations: Choice[] };
const idle = { status: "idle" } as State;
const copy = {
  fr: {
    q: "Copier un questionnaire", qLead: "Toutes les questions sont reprises dans une version à relire.",
    c: "Copier des clauses de contrat", cLead: "Repartir d’un contrat ou d’un ensemble de clauses existant.",
    k: "Copier une liste de contrôle", kLead: "Reprendre les points à vérifier d’un service pour un autre.",
    source: "À copier", target: "Où placer la copie", targetHint: "Seules les versions en préparation de la même bibliothèque sont proposées.", service: "Pour quel service", org: "Entreprise du dossier", orgHint: "La copie est notée dans son historique.",
    name: "Nom de la copie", nameHint: "Il doit être différent des noms déjà utilisés.", reason: "Pourquoi cette copie", save: "Créer la copie", saving: "Copie en cours…",
    ok: "Copie créée. L’original n’a pas changé.", error: "Copie refusée. Changez le nom, ou vérifiez vos droits.", readOnly: "Vous pouvez consulter, pas copier : votre rôle est en lecture seule.",
    contract: "Contrat", clause: "Clauses", choose: "Choisir", nothing: { q: "Aucun questionnaire à copier.", target: "Aucune version en préparation pour cette bibliothèque.", c: "Aucun contrat ni ensemble de clauses à copier.", k: "Aucune liste de contrôle à copier pour le moment.", org: "Aucune entreprise active." },
  },
  ar: {
    q: "نسخ استبيان", qLead: "تُنقل كل الأسئلة إلى نسخة للمراجعة.",
    c: "نسخ بنود عقد", cLead: "الانطلاق من عقد أو مجموعة بنود موجودة.",
    k: "نسخ قائمة تحقق", kLead: "إعادة استعمال نقاط التحقق من خدمة إلى أخرى.",
    source: "المراد نسخه", target: "مكان النسخة", targetHint: "تُعرض فقط النسخ قيد الإعداد من المكتبة نفسها.", service: "لأي خدمة", org: "مؤسسة الملف", orgHint: "تُسجل النسخة في سجلها.",
    name: "اسم النسخة", nameHint: "بحروف لاتينية، ومختلف عن الأسماء المستعملة.", reason: "سبب هذه النسخة", save: "إنشاء النسخة", saving: "جارٍ النسخ…",
    ok: "أُنشئت النسخة. الأصل لم يتغير.", error: "رُفض النسخ. غيّروا الاسم أو تحققوا من صلاحياتكم.", readOnly: "يمكنكم الاطلاع دون النسخ: دوركم للقراءة فقط.",
    contract: "عقد", clause: "بنود", choose: "اختاروا", nothing: { q: "لا استبيان للنسخ.", target: "لا نسخة قيد الإعداد لهذه المكتبة.", c: "لا عقد ولا مجموعة بنود للنسخ.", k: "لا قائمة تحقق للنسخ حالياً.", org: "لا مؤسسة نشطة." },
  },
} as const;
type Locale = "fr" | "ar";

function Options({ choices, label }: { choices: readonly Choice[]; label: string }) {
  return (
    <>
      <option value="">{label}</option>
      {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
    </>
  );
}
/** The technical code is made from the name the person types: nobody has to invent one. */
function CopyName({ locale }: { locale: Locale }) {
  const m = copy[locale], id = useId(), [name, setName] = useState("");
  return (
    <WorkspaceField id={id} label={m.name} hint={m.nameHint}>
      <input id={id} value={name} onChange={(event) => setName(event.target.value)} minLength={3} maxLength={80} pattern=".*[A-Za-z].*" required aria-describedby={`${id}-hint`} />
      <input type="hidden" name="code" value={name.trim() ? codeFromName(name, 80) : ""} />
    </WorkspaceField>
  );
}
function CloneForm({ locale, keyValue, action, children }: { locale: Locale; keyValue: string; action: (state: State, form: FormData) => Promise<State>; children: ReactNode }) {
  const m = copy[locale], id = useId(), [state, submit, pending] = useActionState(action, idle);
  return (
    <form action={submit} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={keyValue} />
      {children}
      <WorkspaceField id={id} label={m.reason} wide><input id={id} name="reason" minLength={3} maxLength={500} required /></WorkspaceField>
      <div className="ws-form__foot">
        <button className="admin-primary-cta" disabled={pending}>{pending ? m.saving : m.save}</button>
        {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "success" ? m.ok : m.error}</p>}
      </div>
    </form>
  );
}
function OrganizationField({ locale, choices }: { locale: Locale; choices: Choice[] }) {
  const m = copy[locale], id = useId();
  return (
    <WorkspaceField id={id} label={m.org} hint={m.orgHint}>
      <select id={id} name="organizationId" required defaultValue="" aria-describedby={`${id}-hint`}><Options choices={choices} label={m.choose} /></select>
    </WorkspaceField>
  );
}
export function ClonePanel({ locale, keys, choices, canMutate }: { locale: Locale; keys: string[]; choices: CloneChoices; canMutate: boolean }) {
  const m = copy[locale], id = useId();
  const [questionnaireId, setQuestionnaireId] = useState("");
  const questionnaires = withoutAdminLabContent(choices.questionnaires, (choice) => [choice.label]);
  const scope = questionnaires.find((choice) => choice.value === questionnaireId)?.scope;
  const releases = choices.releases.filter((choice) => choice.scope === scope);
  if (!canMutate) return <p className="client-access-note" role="status">{m.readOnly}</p>;
  return (
    <div className="client-stack">
      <WorkspaceDisclosure Icon={FileStack} title={m.q} detail={questionnaires.length ? m.qLead : m.nothing.q} open={questionnaires.length > 0}>
        {questionnaires.length ? (
          <CloneForm locale={locale} keyValue={keys[0]!} action={cloneQuestionnaire}>
            <WorkspaceField id={`${id}-q`} label={m.source}>
              <select id={`${id}-q`} name="sourceId" value={questionnaireId} onChange={(event) => setQuestionnaireId(event.target.value)} required><Options choices={questionnaires} label={m.choose} /></select>
            </WorkspaceField>
            <WorkspaceField id={`${id}-t`} label={m.target} hint={scope && !releases.length ? m.nothing.target : m.targetHint}>
              <select id={`${id}-t`} name="targetId" required defaultValue="" key={scope ?? "none"} aria-describedby={`${id}-t-hint`}><Options choices={releases} label={m.choose} /></select>
            </WorkspaceField>
            <CopyName locale={locale} />
          </CloneForm>
        ) : <p>{m.nothing.q}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={ScrollText} tone="peach" title={m.c} detail={choices.contracts.length + choices.clauseSets.length ? m.cLead : m.nothing.c}>
        {!choices.organizations.length ? <p>{m.nothing.org}</p> : choices.contracts.length + choices.clauseSets.length ? (
          <CloneForm locale={locale} keyValue={keys[1]!} action={cloneClauses}>
            <WorkspaceField id={`${id}-c`} label={m.source}>
              <select id={`${id}-c`} name="sourceSelection" required defaultValue="">
                <option value="">{m.choose}</option>
                {choices.contracts.length ? <optgroup label={m.contract}>{choices.contracts.map((choice) => <option key={choice.value} value={`CONTRACT_VERSION|${choice.value}`}>{choice.label}</option>)}</optgroup> : null}
                {choices.clauseSets.length ? <optgroup label={m.clause}>{choices.clauseSets.map((choice) => <option key={choice.value} value={`CLAUSE_SET_VERSION|${choice.value}`}>{choice.label}</option>)}</optgroup> : null}
              </select>
            </WorkspaceField>
            <OrganizationField locale={locale} choices={choices.organizations} />
            <CopyName locale={locale} />
          </CloneForm>
        ) : <p>{m.nothing.c}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={ListChecks} tone="mint" title={m.k} detail={choices.checklists.length ? m.kLead : m.nothing.k}>
        {!choices.organizations.length ? <p>{m.nothing.org}</p> : choices.checklists.length && choices.services.length ? (
          <CloneForm locale={locale} keyValue={keys[2]!} action={cloneChecklist}>
            <WorkspaceField id={`${id}-k`} label={m.source}><select id={`${id}-k`} name="sourceId" required defaultValue=""><Options choices={choices.checklists} label={m.choose} /></select></WorkspaceField>
            <WorkspaceField id={`${id}-s`} label={m.service}><select id={`${id}-s`} name="targetId" required defaultValue=""><Options choices={choices.services} label={m.choose} /></select></WorkspaceField>
            <OrganizationField locale={locale} choices={choices.organizations} />
          </CloneForm>
        ) : <p>{m.nothing.k}</p>}
      </WorkspaceDisclosure>
    </div>
  );
}

"use client";

import { useActionState,useRef,useState } from "react";
import { ListChecks,Plus,RefreshCw,Trash2 } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { publishChecklist,refreshReputation } from "./actions";
import { checklistItems,emptyChecklistRow,PROOF_TYPES,type ChecklistRow,type ProofType } from "./checklist-items";
import { CommandFields,Feedback,idle,Reason,words } from "./shared";

const PROOFS: Readonly<Record<ProofType, readonly [string, string]>> = { DOCUMENT: ["Document", "وثيقة"], IMAGE: ["Photo", "صورة"], URL: ["Lien", "رابط"], CHECKLIST: ["Liste cochée", "قائمة مؤشرة"], OTHER: ["Autre", "أخرى"] };
type Choice = { id: string; name: string };

export function ReferenceTools({ locale, providers, services, serviceVersions, scales, refreshKey, checklistKey }: {
  locale: Locale; providers: readonly Choice[]; services: readonly Choice[]; serviceVersions: readonly Choice[]; scales: readonly Choice[]; refreshKey: string; checklistKey: string;
}) {
  const t = words(locale), [refreshed, refresh, refreshing] = useActionState(refreshReputation, idle), [published, publish, publishing] = useActionState(publishChecklist, idle);
  const [rows, setRows] = useState<readonly ChecklistRow[]>([emptyChecklistRow(0)]), nextKey = useRef(1);
  const change = (key: number, patch: Partial<ChecklistRow>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const field = (row: ChecklistRow, index: number, name: "labelFr" | "labelAr" | "helpFr" | "helpAr", label: string) => {
    const arabic = name.endsWith("Ar"), id = `point-${row.key}-${name}`, long = name.startsWith("help");
    const shared = { id, value: row[name], required: true, lang: arabic ? "ar" : "fr", dir: arabic ? "rtl" as const : "ltr" as const, minLength: long ? 3 : 2, maxLength: long ? 2000 : 500, "aria-label": `${label} — ${t("point", "النقطة")} ${index + 1}` };
    return (
      <WorkspaceField id={id} label={label}>
        {long ? <textarea {...shared} rows={2} onChange={(event) => change(row.key, { [name]: event.target.value })} /> : <input {...shared} type="text" onChange={(event) => change(row.key, { [name]: event.target.value })} />}
      </WorkspaceField>
    );
  };
  return (
    <>
      <WorkspaceDisclosure id="recalculer" Icon={RefreshCw} title={t("Recalculer la réputation d’un sous-traitant", "إعادة حساب سمعة مقاول من الباطن")} detail={t("À partir de ses missions, avis et contrôles enregistrés.", "انطلاقاً من مهامه وتقييماته ومراقباته المسجلة.")}>
        {providers.length && scales.length ? (
          <form action={refresh} className="ws-form">
            <CommandFields locale={locale} idempotencyKey={refreshKey} />
            <WorkspaceField id="refresh-provider" label={t("Sous-traitant", "المقاول من الباطن")}>
              <select id="refresh-provider" name="providerId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id="refresh-service" label={t("Service", "الخدمة")}>
              <select id="refresh-service" name="serviceId" defaultValue=""><option value="">{t("Tous ses services", "كل خدماته")}</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            </WorkspaceField>
            {scales.length === 1 ? <input type="hidden" name="policyVersion" value={scales[0]!.id} /> : (
              <WorkspaceField id="refresh-scale" label={t("Barème", "سلم التقييم")}>
                <select id="refresh-scale" name="policyVersion" required defaultValue={scales[0]!.id}>{scales.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              </WorkspaceField>
            )}
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={refreshing}>{refreshing ? t("Calcul…", "جارٍ الحساب…") : t("Recalculer", "إعادة الحساب")}</button><Feedback state={refreshed} locale={locale} /></div>
          </form>
        ) : <p>{t("Aucun sous-traitant actif, ou aucun barème en vigueur.", "لا يوجد مقاول من الباطن نشط أو لا يوجد سلم تقييم سارٍ.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="points-a-verifier" Icon={ListChecks} tone="mint" title={t("Publier les points à vérifier d’un service", "نشر نقاط التحقق الخاصة بخدمة")} detail={t("La liste que le sous-traitant suit avant de livrer. Elle remplace la précédente.", "القائمة التي يتبعها المقاول من الباطن قبل التسليم. تحل محل السابقة.")}>
        <form action={publish} className="ws-form">
          <CommandFields locale={locale} idempotencyKey={checklistKey} />
          <input type="hidden" name="items" value={JSON.stringify(checklistItems(rows))} />
          <WorkspaceField wide id="checklist-service" label={t("Service", "الخدمة")}>
            <select id="checklist-service" name="serviceVersionId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{serviceVersions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </WorkspaceField>
          <ol className="ws-repeat ws-form__wide">
            {rows.map((row, index) => (
              <li key={row.key}>
                <fieldset className="ws-form">
                  <legend className="font-semibold">{t("Point", "النقطة")} {index + 1}</legend>
                  {field(row, index, "labelFr", t("Nom en français", "الاسم بالفرنسية"))}
                  {field(row, index, "labelAr", t("Nom en arabe", "الاسم بالعربية"))}
                  {field(row, index, "helpFr", t("Comment le vérifier, en français", "كيفية التحقق بالفرنسية"))}
                  {field(row, index, "helpAr", t("Comment le vérifier, en arabe", "كيفية التحقق بالعربية"))}
                  <div className="ws-form__wide" role="group" aria-label={t(`Preuves acceptées pour le point ${index + 1}`, `الأدلة المقبولة للنقطة ${index + 1}`)}>
                    <p>{t("Preuves acceptées. Ne cochez rien si aucune preuve n’est demandée.", "الأدلة المقبولة. لا تؤشروا على شيء إن لم يكن الدليل مطلوباً.")}</p>
                    <div className="flex flex-wrap gap-x-6">
                      {PROOF_TYPES.map((proof) => (
                        <label key={proof} className="ws-check"><input type="checkbox" checked={row.proofs.includes(proof)} onChange={(event) => change(row.key, { proofs: event.target.checked ? [...row.proofs, proof] : row.proofs.filter((value) => value !== proof) })} /><span>{PROOFS[proof][locale === "ar" ? 1 : 0]}</span></label>
                      ))}
                    </div>
                  </div>
                  {rows.length > 1 ? <div className="ws-form__foot"><button type="button" className="admin-soft-cta" onClick={() => setRows((all) => all.filter((item) => item.key !== row.key))}><Trash2 aria-hidden className="size-4" />{t(`Enlever le point ${index + 1}`, `حذف النقطة ${index + 1}`)}</button></div> : null}
                </fieldset>
              </li>
            ))}
          </ol>
          {rows.length < 100 ? <div className="ws-form__foot"><button type="button" className="admin-soft-cta" onClick={() => { const key = nextKey.current; nextKey.current += 1; setRows((all) => [...all, emptyChecklistRow(key)]); }}><Plus aria-hidden className="size-4" />{t("Ajouter un point", "إضافة نقطة")}</button></div> : null}
          <Reason locale={locale} id="checklist-reason" />
          <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={publishing}>{publishing ? t("Publication…", "جارٍ النشر…") : t("Publier la liste", "نشر القائمة")}</button><Feedback state={published} locale={locale} /></div>
        </form>
      </WorkspaceDisclosure>
    </>
  );
}

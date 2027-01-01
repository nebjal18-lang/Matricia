"use client";
import { useActionState,useId,useState } from "react";
import { useRouter } from "next/navigation";
import { FilePen } from "lucide-react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { useOperationKey } from "./use-operation-key";
import { Button } from "@/modules/shared/ui/button";
import { proposeProviderAmendment,type ProviderAmendmentState } from "./provider-amendment-actions";
type SignedDeliverable = { key: string; labelFr: string; labelAr: string };
type Line = { id: string; operation: "ADD" | "REPLACE" | "REMOVE"; target: string; label: string; criteria: string };
export function ProviderAmendmentForm({
  contractId,
  versionId,
  contentHash,
  currency,
  organizationId,
  locale,
  deliverables = [],
}: {
  contractId: string;
  versionId: string;
  contentHash: string;
  currency: string;
  organizationId: string;
  locale: "fr" | "ar";
  deliverables?: SignedDeliverable[];
}) {
  const ar = locale === "ar",
    id = useId(),
    router = useRouter(),
    [key, renewKey] = useOperationKey(),
    [lines, setLines] = useState<Line[]>([]);
  const [fields, setFields] = useState({ reason: "", scopeDelta: "", priceDelta: "0", deadlineDeltaDays: "0" });
  const update = (key: keyof typeof fields, value: string) => setFields((previous) => ({ ...previous, [key]: value }));
  const updateLine = (id: string, patch: Partial<Omit<Line, "id">>) => setLines((previous) => previous.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  const [state, action, pending] = useActionState(
    async (previous: ProviderAmendmentState, form: FormData) => {
      const result = await proposeProviderAmendment(previous, form);
      if (result.status === "success") {
        renewKey();
        setFields({ reason: "", scopeDelta: "", priceDelta: "0", deadlineDeltaDays: "0" });
        setLines([]);
        router.refresh();
      }
      return result;
    },
    { status: "idle" } as ProviderAmendmentState,
  );
  return (
    <WorkspaceDisclosure id="proposer-avenant" Icon={FilePen} tone="coral" title={ar ? "اقتراح ملحق" : "Proposer un avenant"} detail={ar ? "تغيير السعر أو الأجل أو الالتزامات." : "Changer le prix, le délai ou les livrables."}>
      <p>
        {ar
          ? "ينشئ الاقتراح مسودة للمراجعة. الإضافات والاستبدال والسحب لا تصبح نافذة إلا بعد توقيع الطرفين المتحقق منه وإعداد التنفيذ من العميل المخول. تبقى الآثار المالية خاضعة لأوامرها المستقلة."
          : "La proposition crée un brouillon à examiner. Les ajouts, remplacements et retraits nécessitent les signatures vérifiées des deux parties puis la préparation opérationnelle du Client habilité. Les conséquences financières suivent leurs commandes distinctes."}
      </p>
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="contractId" value={contractId} />
        <input type="hidden" name="versionId" value={versionId} />
        <input type="hidden" name="contentHash" value={contentHash} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label className="ws-field ws-form__wide">
          {ar ? "سبب التعديل" : "Motif de l’avenant"}
          <textarea
            id={`${id}-reason`}
            name="reason"
            value={fields.reason}
            onChange={(event) => update("reason", event.target.value)}
            required
            minLength={3}
            maxLength={2000}
           
          />
        </label>
        <label className="ws-field ws-form__wide">
          {ar ? "وصف التغيير التعاقدي" : "Description de la modification contractuelle"}
          <textarea
            name="scopeDelta"
            value={fields.scopeDelta}
            onChange={(event) => update("scopeDelta", event.target.value)}
            required
            minLength={2}
            maxLength={4000}
           
          />
        </label>
        <div className="ws-form ws-form__wide">
          <label className="ws-field">
            {ar ? "تغيير السعر" : "Variation du prix"} ({currency})
            <input
              name="priceDelta"
              value={fields.priceDelta}
              onChange={(event) => update("priceDelta", event.target.value)}
              inputMode="decimal"
              required
             
            />
          </label>
          <label className="ws-field">
            {ar ? "تغيير المدة بالأيام" : "Variation du délai en jours"}
            <input
              name="deadlineDeltaDays"
              value={fields.deadlineDeltaDays}
              onChange={(event) => update("deadlineDeltaDays", event.target.value)}
              type="number"
              required
              min={-3650}
              max={3650}
              step={1}
             
            />
          </label>
        </div>
        <section className="ws-form__wide ws-topic">
          <h3>{ar ? "تغييرات الالتزامات المقترحة" : "Modifications des livrables proposées"}</h3>
          {lines.map((line, index) => (
            <fieldset key={line.id} className="ws-panel">
              <legend>
                {ar ? "تغيير الالتزام" : "Modification de livrable"} {index + 1}
              </legend>
              <input type="hidden" name="lineId" value={line.id} />
              <label className="ws-field">
                {ar ? "نوع التغيير" : "Type de modification"}
                <select
                  name="lineOperation"
                  value={line.operation}
                  onChange={(event) => updateLine(line.id, { operation: event.target.value as Line["operation"], target: "" })}
                 
                >
                  <option value="ADD">{ar ? "إضافة التزام" : "Ajouter un livrable"}</option>
                  <option value="REPLACE" disabled={!deliverables.length}>
                    {ar ? "استبدال التزام موقع" : "Remplacer un livrable signé"}
                  </option>
                  <option value="REMOVE" disabled={!deliverables.length}>
                    {ar ? "سحب التزام موقع" : "Retirer un livrable signé"}
                  </option>
                </select>
              </label>
              {line.operation === "ADD" ? (
                <input type="hidden" name="lineTarget" value="" />
              ) : (
                <label className="ws-field">
                  {ar ? "الالتزام من النسخة الموقعة الحالية" : "Livrable de la version signée courante"}
                  <select
                    name="lineTarget"
                    value={line.target}
                    onChange={(event) => updateLine(line.id, { target: event.target.value })}
                    required
                   
                  >
                    <option value="">{ar ? "اختيار الالتزام" : "Choisir le livrable"}</option>
                    {deliverables.map((item) => (
                      <option key={item.key} value={item.key} disabled={lines.some((other) => other.id !== line.id && other.operation !== "ADD" && other.target === item.key)}>
                        {ar ? item.labelAr : item.labelFr}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {line.operation === "REMOVE" ? (
                <>
                  <input type="hidden" name="lineLabel" value="" />
                  <input type="hidden" name="lineCriteria" value="" />
                  <p>
                    {ar
                      ? "تُحفظ التسليمات والأدلة والقرارات السابقة. لا يعادل السحب قبولاً ولا يمحو النزاعات أو ينشئ استرداداً مالياً."
                      : "Les livraisons, preuves et décisions antérieures restent conservées. Un retrait ne vaut pas réception, n’efface pas un litige et ne crée pas de remboursement."}
                  </p>
                </>
              ) : (
                <>
                  <label className="ws-field">
                    {line.operation === "REPLACE" ? (ar ? "وصف الالتزام البديل" : "Libellé du livrable de remplacement") : ar ? "الوصف الأصلي" : "Libellé original"}
                    <input
                      name="lineLabel"
                      value={line.label}
                      onChange={(event) => updateLine(line.id, { label: event.target.value })}
                      required
                      maxLength={500}
                     
                    />
                  </label>
                  <label className="ws-field">
                    {ar ? "معايير الاستلام الجديدة المطلوب توقيعها، معيار في كل سطر" : "Nouveaux critères de réception à faire signer, un par ligne"}
                    <textarea
                      name="lineCriteria"
                      value={line.criteria}
                      onChange={(event) => updateLine(line.id, { criteria: event.target.value })}
                      required
                      minLength={3}
                      maxLength={15000}
                     
                    />
                  </label>
                  <p className="text-sm text-muted-foreground">
                    {ar
                      ? "يحفظ النص كما أدخلته، دون ترجمة آلية. يتطلب الاستبدال استلاماً مستقلاً ولا يرث قبول الالتزام السابق."
                      : "Le texte libre est conservé tel que vous le saisissez, sans traduction automatique. Un remplacement demande une réception indépendante et n’hérite pas de l’acceptation précédente."}
                  </p>
                </>
              )}
              <Button type="button" variant="outline" className="justify-self-start" onClick={() => setLines((values) => values.filter((v) => v.id !== line.id))}>
                {ar ? "حذف التغيير المقترح" : "Retirer cette modification proposée"}
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            className="justify-self-start" variant="outline"
            disabled={lines.length >= 50}
            onClick={() => setLines((values) => [...values, { id: crypto.randomUUID(), operation: "ADD", target: "", label: "", criteria: "" }])}
          >
            {ar ? "إضافة تغيير التزام" : "Ajouter une modification de livrable"}
          </Button>
        </section>
        <div className="ws-form__foot"><Button disabled={pending || !key}>{pending ? (ar ? "جارٍ الحفظ…" : "Enregistrement…") : ar ? "حفظ الاقتراح" : "Enregistrer la proposition"}</Button></div>
        {state.status !== "idle" ? (
          <p className="ws-form__wide" role={state.status === "error" ? "alert" : "status"}>
            {state.status === "success"
              ? ar
                ? "تم حفظ مسودة الملحق للمراجعة."
                : "Brouillon d’avenant enregistré pour examen."
              : state.reason === "MFA"
                ? ar
                  ? "أكمل التحقق بخطوتين ثم أعد المحاولة."
                  : "Complétez le second facteur puis réessayez."
                : state.reason === "CONFLICT"
                  ? ar
                    ? "تغيرت نسخة العقد. حدّث الملف وراجع الاقتراح."
                    : "La version du contrat a changé. Rechargez le dossier et réexaminez la proposition."
                  : ar
                    ? "تعذر حفظ الاقتراح. تحقق من البيانات والصلاحيات وأعد المحاولة."
                    : "Impossible d’enregistrer la proposition. Vérifiez les données et vos droits, puis réessayez."}
            {state.status === "error" && state.reason === "MFA" ? (
              <a className="ms-2 underline" href={`/${locale}/securite/compte?next=${encodeURIComponent(`/${locale}/sous-traitant/contrats/${contractId}?organizationId=${organizationId}`)}`}>
                {ar ? "إعداد الأمان" : "Configurer la sécurité"}
              </a>
            ) : null}
          </p>
        ) : null}
      </form>
    </WorkspaceDisclosure>
  );
}

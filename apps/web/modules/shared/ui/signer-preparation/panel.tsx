"use client";
import { useState, type FormEvent } from "react";
import { CircleCheckBig, FileText, MapPin, UserRound } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { preparationDocumentUrl, preparationInput, samePreparation, signerPreparationSchema, type PlacementDraft, type SignerPreparation } from "@/modules/shared/lib/signer-preparation/model";

const copy = {
  fr: { first: "Prénom exact", last: "Nom exact", language: "Langue des invitations du fournisseur", french: "Français", english: "Anglais", placements: "Emplacements de ma signature", document: "Document à signer", choose: "Choisir le document", page: "Page", x: "Position horizontale X", y: "Position verticale Y", help: "Ouvrez la page choisie dans l’aperçu. Les positions sont exprimées en points à partir du coin supérieur gauche ; 72 points correspondent à 2,54 cm. Réservez une zone libre de 85 × 37 points et vérifiez qu’aucun texte n’est recouvert.", add: "Ajouter un emplacement", remove: "Retirer cet emplacement", preview: "Aperçu du document exact", open: "Ouvrir le PDF dans un nouvel onglet", previewHelp: "Si votre navigateur ne montre pas le PDF, ouvrez-le dans un nouvel onglet. Vérifiez la page et la zone choisies avant d’enregistrer.", confirm: "J’ai lu le document et vérifié mon identité et chacun des emplacements choisis.", save: "Enregistrer ma préparation", saving: "Enregistrement et vérification…", saved: "Préparation enregistrée et relue. L’envoi attend aussi la préparation des autres signataires et les validations requises.", frozen: "La préparation est verrouillée car l’envoi a commencé ou l’enveloppe a évolué. Vos informations restent consultables.", invalid: "Renseignez votre identité, choisissez les documents et indiquez des positions entières valides. Confirmez ensuite votre vérification.", failed: "L’enregistrement n’a pas pu être confirmé. Vos saisies sont conservées ; relisez le dossier puis réessayez.", forbidden: "Votre autorisation ou votre session a changé. Reconnectez-vous et rouvrez ce dossier.", changed: "Le dossier a évolué. Actualisez la page pour consulter sa préparation actuelle.", scope: "Cette préparation concerne uniquement votre signature. Elle ne déclenche aucun paiement ni approbation contractuelle.", identity: "Mon identité de signature", languageHelp: "Les documents restent disponibles dans leur langue contractuelle. L’invitation YouSign sera envoyée dans la langue choisie.", placement: "Emplacement", selectPreview: "Choisissez un document pour afficher son aperçu.", review: "Vérification avant enregistrement" },
  ar: { first: "الاسم الشخصي الدقيق", last: "الاسم العائلي الدقيق", language: "لغة دعوات مزود التوقيع", french: "الفرنسية", english: "الإنجليزية", placements: "مواضع توقيعي", document: "الوثيقة المراد توقيعها", choose: "اختيار الوثيقة", page: "الصفحة", x: "الموضع الأفقي X", y: "الموضع العمودي Y", help: "افتحوا الصفحة المختارة في المعاينة. تُقاس المواضع بالنقط انطلاقا من الزاوية العلوية اليسرى؛ 72 نقطة تساوي 2,54 سم. احجزوا مساحة فارغة من 85 × 37 نقطة وتأكدوا من عدم تغطية أي نص.", add: "إضافة موضع", remove: "حذف هذا الموضع", preview: "معاينة الوثيقة المطابقة", open: "فتح PDF في علامة تبويب جديدة", previewHelp: "إذا لم يعرض المتصفح الوثيقة، افتحوها في علامة تبويب جديدة. راجعوا الصفحة والموضع قبل الحفظ.", confirm: "قرأت الوثيقة وتحققت من هويتي ومن كل موضع اخترته للتوقيع.", save: "حفظ إعداد توقيعي", saving: "جارٍ الحفظ والتحقق…", saved: "حُفظ الإعداد وأُعيدت قراءته. ينتظر الإرسال أيضا إعداد باقي الموقّعين والاعتمادات اللازمة.", frozen: "قُفل الإعداد لأن الإرسال بدأ أو تغيّر وضع الملف. تظل معلوماتكم متاحة للقراءة.", invalid: "أدخلوا هويتكم واختاروا الوثائق وأرقاما صحيحة للمواضع، ثم أكدوا المراجعة.", failed: "تعذر تأكيد الحفظ. احتُفظ بما أدخلتموه؛ راجعوا الملف ثم أعيدوا المحاولة.", forbidden: "تغيّرت صلاحيتكم أو جلستكم. أعيدوا الاتصال وافتحوا الملف مجددا.", changed: "تغيّر الملف. حدّثوا الصفحة لقراءة الإعداد الحالي.", scope: "يخص هذا الإعداد توقيعكم فقط ولا يُطلق دفعة أو اعتمادا تعاقديا.", identity: "هويتي للتوقيع", languageHelp: "تبقى الوثائق بلغتها التعاقدية. تُرسل دعوة YouSign باللغة المختارة.", placement: "الموضع", selectPreview: "اختاروا وثيقة لعرض معاينتها.", review: "المراجعة قبل الحفظ" },
};
const emptyPlacement = (): PlacementDraft => ({ documentSha256: "", page: "", x: "", y: "" });
export function SignerPreparationPanel({ initial, locale }: { initial: SignerPreparation; locale: "fr" | "ar" }) {
  const m = copy[locale];
  const [current, setCurrent] = useState(initial);
  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [language, setLanguage] = useState<string>(initial.locale);
  const [rows, setRows] = useState<PlacementDraft[]>(initial.fields.length ? initial.fields.map(field => ({ documentSha256: field.documentSha256, page: String(field.page), x: String(field.x), y: String(field.y) })) : [emptyPlacement()]);
  const [previewHash, setPreviewHash] = useState(initial.fields[0]?.documentSha256 ?? initial.documents[0]?.sha256 ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const preview = current.documents.find(document => document.sha256 === previewHash);
  function update(index: number, key: keyof PlacementDraft, value: string) {
    setRows(previous => previous.map((row, i) => i === index ? { ...row, [key]: value } : row));
    setConfirmed(false); setMessage("");
    if (key === "documentSha256") setPreviewHash(value);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setFailed(true);
    if (!confirmed || !current.canConfigure || busy) { setMessage(m.invalid); return; }
    let input;
    try { input = preparationInput(firstName, lastName, language, rows, current.documents); }
    catch { setMessage(m.invalid); return; }
    setBusy(true);
    try {
      const result = await fetch(`/api/signatures/yousign/signers/${current.signerId}/configuration`, { method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal: AbortSignal.timeout(15000) });
      if (!result.ok) { setMessage(result.status === 401 || result.status === 403 ? m.forbidden : result.status === 409 ? m.changed : result.status === 400 ? m.invalid : m.failed); return; }
      const receipt: unknown = await result.json();
      if (!receipt || typeof receipt !== "object" || (receipt as { outcome?: unknown }).outcome !== "YOUSIGN_SIGNER_CONFIGURED" || (receipt as { signerId?: unknown }).signerId !== current.signerId) { setMessage(m.failed); return; }
      const readback = await fetch(`/api/signatures/yousign/envelopes/${current.envelopeId}/preparation`, { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!readback.ok) { setMessage(m.failed); return; }
      const parsed = signerPreparationSchema.safeParse(await readback.json());
      if (!parsed.success || parsed.data.envelopeId !== current.envelopeId || parsed.data.signerId !== current.signerId || !samePreparation(parsed.data, input)) { setMessage(m.changed); return; }
      setCurrent(parsed.data); setFailed(false); setMessage(m.saved);
    } catch { setMessage(m.failed); }
    finally { setBusy(false); }
  }
  const locked = busy || !current.canConfigure;
  return <div className="client-stack" dir={locale === "ar" ? "rtl" : "ltr"}>
    <p className="client-access-note">{m.scope}</p>
    {!current.canConfigure ? <p role="status" className="client-access-note">{m.frozen}</p> : null}
    <section aria-labelledby="source-preview" className="client-card">
      <WorkspaceHeading id="source-preview" Icon={FileText} title={m.preview} detail={m.previewHelp}>
        {preview ? <a href={preparationDocumentUrl(current.envelopeId,preview.id)} target="_blank" rel="noreferrer" className="client-ghost-link">{m.open}</a> : null}
      </WorkspaceHeading>
      {preview ? <><p className="break-words"><strong>{preview.fileName} · {preview.locale.toUpperCase()}</strong></p><iframe title={`${m.preview} — ${preview.fileName}`} src={`${preparationDocumentUrl(current.envelopeId,preview.id)}#page=${rows.find(row => row.documentSha256 === preview.sha256)?.page || 1}&zoom=page-width`} className="h-[65vh] min-h-80 w-full rounded-lg border bg-white"/></> : <p>{m.selectPreview}</p>}
    </section>
    <form onSubmit={event => void save(event)} aria-busy={busy} className="client-stack">
      <section className="client-card" aria-labelledby="signer-identity">
        <WorkspaceHeading id="signer-identity" Icon={UserRound} tone="peach" title={m.identity} />
        <fieldset disabled={locked} className="ws-form">
          <WorkspaceField id="signer-first" label={m.first}><input id="signer-first" name="firstName" autoComplete="given-name" required maxLength={100} value={firstName} onChange={event => { setFirstName(event.target.value); setConfirmed(false); }}/></WorkspaceField>
          <WorkspaceField id="signer-last" label={m.last}><input id="signer-last" name="lastName" autoComplete="family-name" required maxLength={100} value={lastName} onChange={event => { setLastName(event.target.value); setConfirmed(false); }}/></WorkspaceField>
          <WorkspaceField id="signer-language" label={m.language} hint={m.languageHelp}><select id="signer-language" name="providerLocale" aria-describedby="signer-language-hint" value={language} onChange={event => { setLanguage(event.target.value); setConfirmed(false); }}><option value="fr">{m.french}</option><option value="en">{m.english}</option></select></WorkspaceField>
        </fieldset>
      </section>
      <section className="client-card" aria-labelledby="signer-places">
        <WorkspaceHeading id="signer-places" Icon={MapPin} tone="mint" title={m.placements} detail={m.help} />
        <fieldset disabled={locked} className="client-stack">
          {rows.map((row,index) => <fieldset key={index} className="ws-panel"><legend>{m.placement} {index + 1}</legend>
            <div className="ws-form">
              <WorkspaceField id={`place-${index}-document`} label={m.document}><select id={`place-${index}-document`} required value={row.documentSha256} onChange={event => update(index,"documentSha256",event.target.value)}><option value="">{m.choose}</option>{current.documents.map(document => <option key={document.id} value={document.sha256}>{document.fileName} · {document.locale.toUpperCase()}</option>)}</select></WorkspaceField>
              {(["page","x","y"] as const).map(key => <WorkspaceField key={key} id={`place-${index}-${key}`} label={m[key]}><input id={`place-${index}-${key}`} type="number" inputMode="numeric" min={key === "page" ? 1 : 0} max={key === "page" ? 9999 : key === "x" ? 510 : 804} step={1} required value={row[key]} onFocus={() => row.documentSha256 && setPreviewHash(row.documentSha256)} onChange={event => update(index,key,event.target.value)}/></WorkspaceField>)}
              {rows.length > 1 ? <div className="ws-form__foot"><button type="button" onClick={() => { setRows(previous => previous.filter((_,i) => i !== index)); setConfirmed(false); }} className="client-ghost-link">{m.remove}</button></div> : null}
            </div>
          </fieldset>)}
          {rows.length < 10 ? <div className="ws-actions"><button type="button" onClick={() => { setRows(previous => [...previous,emptyPlacement()]); setConfirmed(false); }} className="client-ghost-link">{m.add}</button></div> : null}
        </fieldset>
      </section>
      <section className="client-card" aria-labelledby="signer-review">
        <WorkspaceHeading id="signer-review" Icon={CircleCheckBig} title={m.review} />
        <fieldset disabled={locked} className="ws-form">
          <label className="ws-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required/><span>{m.confirm}</span></label>
          <div className="ws-form__foot"><button type="submit" disabled={locked} className="client-cta">{busy ? m.saving : m.save}</button></div>
        </fieldset>
        {message ? <p role={failed ? "alert" : "status"}>{message}</p> : null}
      </section>
    </form>
  </div>;
}

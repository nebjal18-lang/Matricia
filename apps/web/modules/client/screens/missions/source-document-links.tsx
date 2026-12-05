type Props=({kind:"contract";id:string;versionId:string}|{kind:"amendment";id:string})&{
  /** false when the version has no canonical source yet: no link is offered. Unknown (undefined) keeps the links. */
  available?:boolean;
  locale?:"fr"|"ar";
};
/** These are unsigned source documents; signing evidence is a separate record. */
export function SourceDocumentLinks(props:Props){
  if(props.available===false)return<p className="mt-3 text-sm text-muted-foreground" role="note">{props.locale==="ar"?"وثيقة المصدر الرسمية قيد الإعداد لدى ماتريسيا. ستتوفر للتنزيل فور اعتمادها.":"Le document source officiel est en cours d’établissement par Matricia. Il sera téléchargeable dès sa validation."}</p>;
  const path=props.kind==="contract"?"contracts":"amendments";
  return<div className="mt-3 flex flex-wrap gap-4">{(["fr","ar"]as const).map(locale=>{const query=new URLSearchParams({locale,...(props.kind==="contract"?{contractVersionId:props.versionId}:{})});return<a key={locale} href={`/api/signatures/${path}/${encodeURIComponent(props.id)}/documents?${query}`} lang={locale} className="inline-flex min-h-11 items-center underline">{locale==="fr"?"Document source PDF — français":"وثيقة المصدر PDF — العربية"}</a>;})}</div>;
}

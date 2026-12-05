import {z} from "zod";
import {getSupabaseServerClient} from "@/modules/shared/lib/supabase/server";
import {getSupabaseAdminClient} from "@/modules/shared/lib/supabase/admin";
import {getOrArchiveSignatureDocument,type SignatureDocumentInput} from "./archive";
const headers={"cache-control":"no-store, private","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
export async function signatureDocumentResponse(request:Request,input:SignatureDocumentInput){
 const url=new URL(request.url),language=url.searchParams.get("locale")??"fr";
 if(!["fr","ar"].includes(language)||Object.values(input).some((value,index)=>index>0&&!z.string().uuid().safeParse(value).success))return Response.json({code:"SIGNATURE_DOCUMENT_NOT_FOUND"},{status:404,headers});
 const client=await getSupabaseServerClient(),{data:auth,error}=await client.auth.getUser();if(error||!auth.user)return Response.json({code:"UNAUTHENTICATED"},{status:401,headers});
 const result=await getOrArchiveSignatureDocument(client,()=>getSupabaseAdminClient({timeoutMs:10000}),input,language as"fr"|"ar",auth.user.id);
 if(!result.ok){
  const status=result.code==="SIGNATURE_DOCUMENT_NOT_FOUND"?404:result.code==="SIGNATURE_DOCUMENT_SOURCE_REQUIRED"||result.code==="SIGNATURE_DOCUMENT_ARCHIVE_PAIR_INCOMPLETE"?409:503;
  // A person who clicked a download link gets an explanation page, never raw JSON.
  if(request.headers.get("accept")?.includes("text/html"))return failurePage(request,language as"fr"|"ar",status);
  return Response.json({code:result.code},{status,headers});
 }
 return new Response(new Uint8Array(result.bytes),{headers:{...headers,"content-type":"application/pdf","content-disposition":`attachment; filename="${input.kind.toLowerCase()}-source-${result.sourceId}-${language}.pdf"`,"content-length":String(result.bytes.length),etag:`"${result.artifact.pdf_sha256}"`,"x-matricia-document-kind":"UNSIGNED_SOURCE_DOCUMENT"}});
}
const failureCopy={
 fr:{title:"Document indisponible",back:"Revenir à la page précédente",
  404:"Ce document n’existe pas ou vous n’y avez pas accès.",
  409:"Ce document n’a pas encore de version source officielle. Il sera téléchargeable dès que Matricia l’aura établie.",
  503:"Le document ne peut pas être préparé pour le moment. Réessayez dans quelques minutes."},
 ar:{title:"المستند غير متاح",back:"العودة إلى الصفحة السابقة",
  404:"هذا المستند غير موجود أو لا تملكون صلاحية الوصول إليه.",
  409:"لا يتوفر لهذا المستند بعد إصدار مصدري رسمي. سيصبح قابلاً للتنزيل فور اعتماده من ماتريسيا.",
  503:"تعذر تجهيز المستند حالياً. حاولوا مجدداً بعد بضع دقائق."},
} as const;
function failurePage(request:Request,language:"fr"|"ar",status:404|409|503){
 const copy=failureCopy[language],origin=new URL(request.url).origin;
 let back=`/${language}`;
 const referer=request.headers.get("referer");
 if(referer){try{const parsed=new URL(referer);if(parsed.origin===origin)back=`${parsed.pathname}${parsed.search}`;}catch{/* malformed referer: keep the locale home */}}
 const safeBack=back.replace(/[&<>"']/gu,(char)=>`&#${char.charCodeAt(0)};`);
 const html=`<!doctype html><html lang="${language}" dir="${language==="ar"?"rtl":"ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${copy.title}</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#f6f7fb;color:#1b1c25;display:grid;place-items:center;min-height:100vh;padding:1rem;box-sizing:border-box}main{max-width:32rem;background:#fff;border:1px solid #d5d8e1;border-radius:16px;padding:2rem}h1{font-size:1.375rem;margin:0 0 .75rem}p{line-height:1.6;margin:0 0 1.5rem}a{display:inline-block;min-height:2.75rem;line-height:2.75rem;padding:0 1.25rem;border-radius:999px;background:#b8373e;color:#fff;text-decoration:none;font-weight:600}a:focus-visible{outline:3px solid #1b1c25;outline-offset:3px}</style></head><body><main><h1>${copy.title}</h1><p>${copy[status]}</p><a href="${safeBack}">${copy.back}</a></main></body></html>`;
 return new Response(html,{status,headers:{...headers,"content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'"}});
}

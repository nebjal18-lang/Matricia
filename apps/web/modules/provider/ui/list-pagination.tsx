import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
export function ProviderListPagination({locale,path,query,page,hasMore}:{locale:Locale;path:string;query:string;page:number;hasMore:boolean}){
 // A single page needs no pager: an isolated "Page 1" only adds noise.
 if(page<=1&&!hasMore)return null;
 const href=(next:number)=>{const p=new URLSearchParams(query.replace(/^\?/,""));p.set("page",String(next));return `${path}?${p}`;};
 return <nav className="workspace-pager" aria-label={locale==="ar"?"صفحات القائمة":"Pages de la liste"}>{page>1?<Link className="client-ghost-link" href={href(page-1)}>{locale==="ar"?"السابق":"Précédente"}</Link>:null}<span>{locale==="ar"?"الصفحة":"Page"} {page}</span>{hasMore?<Link className="client-ghost-link" href={href(page+1)}>{locale==="ar"?"التالي":"Suivante"}</Link>:null}</nav>;
}

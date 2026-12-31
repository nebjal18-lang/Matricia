import type { QuotePrefill } from "@/modules/provider/screens/devis/prefill";
import { quoteUnitLabel } from "./units";
export type QuoteRevisionDifference={field:keyof QuotePrefill|`line:${number}`;before:string;after:string};
const fields=["currency","paymentTerms","maintenanceTerms","solution","deliverables","inclusions","exclusions","prerequisites","warranty","correctionTerms","proposedStartDate","durationDays","validUntil"]as const;
const lineText=(line:QuotePrefill["lines"][number]|undefined,currency:string|undefined,locale:"fr"|"ar")=>{
 if(!line)return "—";const ar=locale==="ar";
 const recurrence:Record<string,[string,string]>={MONTH:["mensuel","شهري"],QUARTER:["trimestriel","ربع سنوي"],YEAR:["annuel","سنوي"]};
 return `${line.label} · ${line.quantity} ${quoteUnitLabel(line.unitCode,locale)} · ${line.unitPrice} ${currency??""} · ${line.itemKind==="ONE_TIME"?(ar?"مرة واحدة":"ponctuel"):(ar?"متكرر":"récurrent")} ${recurrence[line.recurrenceInterval]?.[ar?1:0]??""}`;
};
/** Compares immutable persisted values, never a mutable browser draft or floating-point totals. */
export function compareQuoteRevisions(before:QuotePrefill,after:QuotePrefill,locale:"fr"|"ar"="fr"):QuoteRevisionDifference[]{
 const changes:QuoteRevisionDifference[]=[];
 for(const field of fields)if((before[field]??"")!==(after[field]??""))changes.push({field,before:before[field]??"",after:after[field]??""});
 for(let index=0;index<Math.max(before.lines.length,after.lines.length);index++)if(JSON.stringify(before.lines[index])!==JSON.stringify(after.lines[index])){const was=lineText(before.lines[index],before.currency,locale),now=lineText(after.lines[index],after.currency,locale);changes.push({field:`line:${index+1}`,before:was,after:was===now?`${now} · ${locale==="ar"?"تغيرت قاعدة الضريبة":"règle de TVA changée"}`:now});}
 const pricing=(value:QuotePrefill["optionPriceBasis"])=>value==="EXCLUDING_TAX"?(locale==="ar"?"دون الضريبة، خارج الإجمالي الأساسي":"Hors taxes, hors total de base"):(locale==="ar"?"قاعدة ضريبية غير مثبتة":"Base fiscale non établie");
 if((before.optionPriceBasis??null)!==(after.optionPriceBasis??null))changes.push({field:"optionPriceBasis",before:pricing(before.optionPriceBasis),after:pricing(after.optionPriceBasis)});
 const optionText=(snapshot:QuotePrefill)=>(snapshot.options??[]).map(option=>`${option.label} · ${option.price} ${snapshot.currency??""} · ${pricing(snapshot.optionPriceBasis)}`).join("\n");
 if(JSON.stringify(before.options??[])!==JSON.stringify(after.options??[]))changes.push({field:"options",before:optionText(before),after:optionText(after)});
 const originals=(snapshot:QuotePrefill)=>(snapshot.attachments??[]).map(({documentVersionId,title})=>({documentVersionId,title}));
 const titles=(snapshot:QuotePrefill)=>originals(snapshot).map(item=>item.title).join("\n");
 if(JSON.stringify(originals(before))!==JSON.stringify(originals(after))){const was=titles(before),now=titles(after);changes.push({field:"attachments",before:was,after:was===now?`${now} · ${locale==="ar"?"استُبدل الملف":"fichier remplacé"}`:now});}
 return changes;
}

import {casablancaLocalToIso} from "@/modules/shared/lib/geo/casablanca-time";
import {casablancaWallClock} from "@/modules/shared/lib/format/display";
function localLabel(instant:number){
 return casablancaWallClock(instant)?.toISOString().slice(0,16)??"";
}
/** Refuse a non-existent or ambiguous Moroccan wall-clock time. */
export function parseBenefitSchedule(value:string):string|null{
 const proposed=casablancaLocalToIso(value);if(!proposed)return null;
 const instant=Date.parse(proposed);if(localLabel(instant)!==value)return null;
 if(localLabel(instant-3600000)===value||localLabel(instant+3600000)===value)return null;
 return proposed;
}
export function defaultBenefitSchedule(instant:number){return localLabel(instant+300000);}

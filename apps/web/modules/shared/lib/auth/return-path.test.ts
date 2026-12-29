import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./return-path";
describe("local auth return path",()=>{
 it.each(["fr","ar"])("preserves %s dossier and query",locale=>{const path=`/${locale}/client/demandes/id?organizationId=org&q=devis%20annuel&tab=offres`;expect(safeReturnPath(path,locale)).toBe(path);});
 it.each(["https://evil.invalid/","//evil.invalid/","/fr/../../evil","/fr/%2e%2e/evil","/fr/\\evil","/fr/%5cevil","/fr/client?x=%0aevil","/ar/client"])("rejects unsafe return %s",value=>{expect(safeReturnPath(value,"fr")).toBeUndefined();});
 it("rejette une adresse absolue, même vers l’origine de référence",()=>{expect(safeReturnPath("https://matricia.invalid/fr/client","fr")).toBeUndefined();});
 it("n’accepte que les langues servies et des chaînes",()=>{expect(safeReturnPath("/en/client","en")).toBeUndefined();expect(safeReturnPath(42,"fr")).toBeUndefined();expect(safeReturnPath(undefined,"ar")).toBeUndefined();});
 it("borne la longueur à 4096 caractères inclus",()=>{const base="/fr/";expect(safeReturnPath(base+"a".repeat(4092),"fr")).toBe(base+"a".repeat(4092));expect(safeReturnPath(base+"a".repeat(4093),"fr")).toBeUndefined();});
});

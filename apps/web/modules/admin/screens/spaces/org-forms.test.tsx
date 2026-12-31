import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("./org-actions",()=>({requestOrganizationMutation:async()=>({status:"idle"})}));
import { ArchiveOrganizationForm, CreateOrganizationForm, EditOrganizationForm } from "./org-forms";
describe("Organization ICE input",()=>{
 it.each([["fr","15 chiffres"],["ar","15 رقماً"]] as const)("explains the exact server-aligned fifteen digits in %s",(locale,digits)=>{
  const html=renderToStaticMarkup(<CreateOrganizationForm locale={locale} query=""/>);
  expect(html).toContain("ICE");expect(html).toContain('aria-describedby="create-ice-hint"');expect(html).toContain('pattern="[0-9]{15}"');expect(html).toContain(digits);expect(html).toContain("RC");expect(html).toContain("IF");
 });
 it("keeps the create form main stack before the side panel and pins layout columns in CSS",()=>{
  const html=renderToStaticMarkup(<CreateOrganizationForm locale="fr" query=""/>);
  expect(html.indexOf('class="client-stack"')).toBeLessThan(html.indexOf("<aside"));
  expect(html.indexOf("admin-note")).toBeLessThan(html.indexOf('class="client-stack"'));
  const css=readFileSync(new URL("../../ui/admin-experience.css",import.meta.url),"utf8");
  expect(css).toContain(".admin-form-layout > .admin-note");
  expect(css).toContain("grid-column: 1 / -1");
  expect(css).toContain(".admin-form-layout > :is(div, section, form).client-stack");
  expect(css).toContain(".admin-form-layout > aside");
 });
});

describe("Organization change request",()=>{
 const edit=(locale:"fr"|"ar")=>renderToStaticMarkup(<EditOrganizationForm locale={locale} query="" organizationId="o1" displayName="Atelier Test" legalName="Atelier Test SARL" status="ACTIVE" updatedAt={null} rowVersion={4} details={{city:"Agadir",adminLevel:"2",parent:"Groupe",legalForm:"SARL"}}/>);
 it("starts with no change listed and never offers a draft that would be sent",()=>{
  const html=edit("fr");
  expect(html).toContain("Aucun changement pour l’instant.");
  expect(html).not.toContain('name="draft"');
  expect(edit("ar")).toContain("لا تعديل حتى الآن.");
 });
 it("sends back the stored details that are no longer shown, so a change never erases them",()=>{
  const html=edit("fr");
  for(const [name,value] of [["legalForm","SARL"],["adminLevel","2"],["parent","Groupe"]])expect(html).toContain(`name="${name}" value="${value}"`);
  expect(html).toContain('name="expectedRowVersion" value="4"');
 });
 it.each([["archive","RESTRICT_ENTITY","Archivée"],["disable","SUSPEND_ENTITY","Suspendue"]] as const)("says what %s really does",(mode,intent,state)=>{
  const html=renderToStaticMarkup(<ArchiveOrganizationForm locale="fr" query="" organizationId="o1" displayName="Atelier Test" status="ACTIVE" mode={mode}/>);
  expect(html).toContain(`value="${intent}"`);expect(html).toContain(state);
  expect(html).toContain("Personne n’est prévenu automatiquement");expect(html).toContain("Deux autres personnes");
 });
});

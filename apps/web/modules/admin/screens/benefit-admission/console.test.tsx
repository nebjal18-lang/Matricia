import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it,vi } from "vitest";
import { BenefitPolicyFields,quotaScopeLabel } from "./console";
vi.mock("@/modules/shared/lib/supabase/client",()=>({getSupabaseBrowserClient:vi.fn()}));
describe("benefit policy approval form",()=>{
 it("requires explicit quota and capacity choices, never a default global scope",()=>{
  const html=renderToStaticMarkup(<BenefitPolicyFields locale="fr" declaredQuota={null}/>);
  expect(html.match(/value="" selected=""/g)).toHaveLength(2);expect(html).toContain('name="humanEvidence"');expect(html).not.toContain('checked=""');
  expect(html).toContain("le client confirme la réception");expect(html).toContain("Comment limiter ?");
 });
 it("shows a source quota as immutable and prevents silently choosing no quota",()=>{
  const html=renderToStaticMarkup(<BenefitPolicyFields locale="fr" declaredQuota="9007199254740993"/>);
  expect(html).toContain("9007199254740993");expect(html).toContain('readOnly=""');expect(html).toContain('value="NONE" disabled=""');
 });
 it("uses clear Arabic labels and server-period semantics",()=>{
  const html=renderToStaticMarkup(<BenefitPolicyFields locale="ar" declaredQuota={null}/>);
  expect(html).toContain("كيف يُحدَّد الاستعمال؟");expect(html).toContain("يؤكد العميل الاستلام");
  expect(quotaScopeLabel("ORGANIZATION_SUBSCRIPTION_PERIOD","fr")).toContain("période d’abonnement payée");
 });
});

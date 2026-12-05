import { z } from "zod";
import { getLegalDocument } from "@/modules/public/data/legal/documents";
import { resolveLegalPublication, type LegalPublication } from "@/modules/public/data/legal/publication";
import { loadLegalPublication } from "@/modules/public/data/legal/publication-loader";
import { getSupabaseAdminClient } from "@/modules/shared/lib/supabase/admin";
import { TERMS_VERSION,PRIVACY_VERSION } from "../legal-consent";
export const currentSetSchema=z.object({id:z.string().uuid(),terms_version:z.string(),privacy_version:z.string(),locale:z.enum(["fr","ar"]),source_hash:z.string().regex(/^[0-9a-f]{64}$/u),publication_ref:z.string().optional()});
export function currentConsentSnapshot(locale:"fr"|"ar",publication:LegalPublication=resolveLegalPublication({env:process.env})){
 return {terms:getLegalDocument(locale,"conditions"),privacy:getLegalDocument(locale,"confidentialite"),publication:{values:publication.values,missing:publication.missing,configuration_complete:publication.ready}};
}
/**
 * Text changes under an existing version fail closed; bump the approved version explicitly.
 * Sets are keyed by the published identity (approved COMPANY revision, ENV or SAMPLE), so an
 * approved identity change in the administration yields a new set that users re-accept.
 */
export async function ensureCurrentConsentDocuments(locale:"fr"|"ar"){
 const publication=await loadLegalPublication(),snapshot=currentConsentSnapshot(locale,publication);
 const result=await getSupabaseAdminClient().rpc("register_legal_consent_documents_v2",{p_terms_version:TERMS_VERSION,p_privacy_version:PRIVACY_VERSION,p_locale:locale,p_snapshot:snapshot,p_publication_ref:publication.ref});
 const parsed=currentSetSchema.safeParse(result.data);
 if(result.error||!parsed.success||parsed.data.terms_version!==TERMS_VERSION||parsed.data.privacy_version!==PRIVACY_VERSION||parsed.data.locale!==locale||parsed.data.publication_ref!==publication.ref)throw new Error("LEGAL_DOCUMENT_SET_UNAVAILABLE");
 return{...parsed.data,snapshot};
}

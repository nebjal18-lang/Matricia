import { FranchiseNestedPage } from "@/modules/franchise/screens/spaces/nested-screens";

type RenewalsSearchParams = Parameters<typeof FranchiseNestedPage>[0]["searchParams"];

/**
 * Segment statique : sans lui, `documents/[documentId]` capte « renouvellements »,
 * exige un UUID et répond 404. La vue reste servie par l’écran imbriqué partagé.
 */
export default async function FranchiseDocumentRenewalsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: RenewalsSearchParams }) {
  const { locale } = await params;
  return FranchiseNestedPage({ params: Promise.resolve({ locale, slug: ["documents", "renouvellements"] }), searchParams });
}

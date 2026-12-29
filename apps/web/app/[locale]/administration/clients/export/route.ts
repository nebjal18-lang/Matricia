import { NextResponse } from "next/server";
import { loadAdminClientDirectory } from "@/modules/admin/data/spaces/actors-repository";
import { filterClientDirectory } from "@/modules/admin/data/spaces/client-directory-filter";
import { csvDocument } from "@/modules/shared/lib/csv/export";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const directory = await loadAdminClientDirectory(locale);
  if (directory.reason === "UNAUTHENTICATED") {
    return NextResponse.redirect(new URL(`/${locale}/connexion`, request.url));
  }
  if (directory.reason) {
    return NextResponse.json({ error: directory.reason }, { status: directory.reason === "FORBIDDEN" ? 403 : 503 });
  }
  const search = new URL(request.url).searchParams;
  const { filtered } = filterClientDirectory(directory.organizations, directory.cases, {
    testAccounts: directory.testAccounts,
    search: search.get("q") ?? undefined,
    status: search.get("status") ?? undefined,
    compliance: search.get("compliance") ?? undefined,
    includeFixtures: search.get("fixtures") === "1" || search.get("fixtures") === "true",
  });
  const header = locale === "ar"
    ? ["المعرف", "الاسم", "الاسم القانوني", "الحالة", "الطلبات", "النزاعات"]
    : ["id", "display_name", "legal_name", "status", "open_requests", "open_disputes"];
  // Les noms sont saisis par les organisations : csvDocument neutralise les formules de tableur.
  const body = csvDocument([header, ...filtered.map((org) => [org.id, org.display_name, org.legal_name, org.status, org.open_requests, org.open_disputes])]);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="clients-${locale}.csv"`,
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/modules/shared/lib/supabase/proxy";

// A malformed invitation code must answer 404: inside the page, streaming has already sent 200.
const INVITATION = /^\/(?:fr|ar)\/invitation\/([^/]+)\/?$/u;

export async function proxy(request: NextRequest) {
  const code = INVITATION.exec(request.nextUrl.pathname)?.[1];
  if (code && !/^[A-Z0-9][A-Z0-9_-]{7,63}$/iu.test(code)) {
    return NextResponse.rewrite(new URL("/introuvable", request.url), { status: 404 });
  }
  return refreshSupabaseSession(request);
}

export const config = {
  // Static icons must bypass session refresh: /favicon.ico is not a locale route,
  // so getPublicEnvironment() would otherwise run and can 500 the asset rewrite.
  matcher: ["/((?!_next/|favicon\\.ico|favicon\\.svg|.*\\.(?:ico|svg|png|jpg|jpeg|gif|webp|woff2?)$).*)"],
};

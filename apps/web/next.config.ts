import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import { resolve } from "node:path";
import { resolvePublicSupabaseEnvironment } from "./modules/shared/lib/public-supabase-environment";
import { paymentFormActionPolicy } from "./modules/shared/lib/payment-form-policy";
import { applyPreviewIsolationDefaults, assertPreviewIsolation, assertProductionAppOrigin } from "./modules/shared/lib/preview-isolation";

loadEnvConfig(resolve(import.meta.dirname, "../.."), process.env.NODE_ENV !== "production", console, true);

// Preview inherits Production APP_ENV / URL / missing isolation refs on Vercel.
applyPreviewIsolationDefaults(process.env);

const {
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
} = resolvePublicSupabaseEnvironment({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_URL: process.env.SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
});

const supabaseOrigin = new URL(supabaseUrl).origin;
assertPreviewIsolation({
  VERCEL_ENV: process.env.VERCEL_ENV,
  APP_ENV: process.env.APP_ENV,
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  STAGING_SUPABASE_PROJECT_REF: process.env.STAGING_SUPABASE_PROJECT_REF,
  PRODUCTION_SUPABASE_PROJECT_REF: process.env.PRODUCTION_SUPABASE_PROJECT_REF,
});
assertProductionAppOrigin({
  VERCEL_ENV: process.env.VERCEL_ENV,
  APP_ENV: process.env.APP_ENV,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});
const isProduction = process.env.NODE_ENV === "production";
const isVercelPreview = process.env.VERCEL_ENV === "preview";
const vercelLive = "https://vercel.live";
const allowVercelLive = !isProduction || isVercelPreview;
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  paymentFormActionPolicy({PAYMENT_PROVIDER:process.env.PAYMENT_PROVIDER,PAYMENT_PROVIDER_ALLOWLIST:process.env.PAYMENT_PROVIDER_ALLOWLIST,CMI_GATEWAY_URL:process.env.CMI_GATEWAY_URL,CMI_GATEWAY_ALLOWED_HOSTS:process.env.CMI_GATEWAY_ALLOWED_HOSTS}),
  "object-src 'none'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}${allowVercelLive ? ` ${vercelLive}` : ""}`,
  `connect-src 'self' ${supabaseOrigin}${isProduction ? "" : " ws: wss:"}${allowVercelLive ? ` ${vercelLive}` : ""}`,
  `frame-src 'self'${allowVercelLive ? ` ${vercelLive}` : ""}`,
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "x-vercel-skip-toolbar", value: "1" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  },
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
] as const;

const longLivedAssetCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] as const;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Preview comments patch static files after upload. Immutable assets reject that patch.
  supportsImmutableAssets: false,
  serverExternalPackages:["pdfmake","@fontsource/noto-sans-arabic"],
  outputFileTracingIncludes:{
    "/api/**":["./node_modules/@fontsource/noto-sans-arabic/package.json","./node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-latin-400-normal.woff","./node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff"],
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "radix-ui", "date-fns", "recharts", "@base-ui/react"],
    // Transport headroom only; the server action still enforces the 10 MiB document policy.
    serverActions: { bodySizeLimit: "12mb" },
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
    // Liste de codes de bibliothèques, sans secret : le navigateur doit proposer la même que le serveur.
    MATRICIA_PUBLIC_LIBRARIES: process.env.MATRICIA_PUBLIC_LIBRARIES ?? "",
  },
  redirects() {
    // The admin client fiche is a tab of the single organization fiche. Redirecting
    // before rendering avoids a blank streamed page while the page-level redirect runs.
    return [
      {
        source: "/:locale(fr|ar)/administration/clients/:organizationId",
        destination: "/:locale/administration/entreprises/:organizationId?onglet=client",
        permanent: false,
      },
    ];
  },
  async headers() {
    // Immutable static caching breaks Turbopack HMR in local/dev (stale JS/CSS).
    const assetCache = isProduction ? longLivedAssetCache : [{ key: "Cache-Control", value: "no-store" }] as const;
    return [
      { source: "/:path*", headers: [...securityHeaders] },
      { source: "/_next/static/:path*", headers: [...assetCache] },
      { source: "/home-v2/:path*", headers: [...longLivedAssetCache] },
      { source: "/scenes/:path*", headers: [...longLivedAssetCache] },
      { source: "/favicon.ico", headers: [...longLivedAssetCache] },
      { source: "/favicon.svg", headers: [...longLivedAssetCache] },
      { source: "/social-card.svg", headers: [...longLivedAssetCache] },
      {
        source: "/api/signatures/yousign/envelopes/:envelopeId/documents/:documentId",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/favicon.svg" }];
  },
};

export default nextConfig;

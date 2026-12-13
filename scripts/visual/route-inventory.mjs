import { readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const pageRoot = resolve(import.meta.dirname, "../../apps/web/app/[locale]");

function collect(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collect(path);
    return entry.isFile() && entry.name === "page.tsx" ? [path] : [];
  });
}

/**
 * Shared pages rendered per workspace. The provider home is the shared
 * dashboard opened with workspace=provider, so it is audited in the provider
 * space as well as in the shared one.
 */
const workspaceRoutes = [
  { route: "tableau-de-bord", space: "provider", dynamic: false, query: { workspace: "provider" }, file: "apps/web/app/[locale]/tableau-de-bord/page.tsx" },
  // Filtered views of the read-only audit journal: a filter hit, a second filter, and the empty state.
  { route: "administration/audit", space: "admin", dynamic: false, query: { action: "PROVIDER_CREDIT_NOTE_ISSUED" }, file: "apps/web/app/[locale]/administration/audit/page.tsx" },
  { route: "administration/audit", space: "admin", dynamic: false, query: { resource: "provider_invoice_recipient_correction_requests" }, file: "apps/web/app/[locale]/administration/audit/page.tsx" },
  { route: "administration/audit", space: "admin", dynamic: false, query: { action: "NO_SUCH_ACTION_FOR_EMPTY_STATE" }, file: "apps/web/app/[locale]/administration/audit/page.tsx" },
];

export function visualRouteInventory() {
  const pages = collect(pageRoot).map((file) => {
    const segments = relative(pageRoot, file).split(sep).slice(0, -1)
      .filter((segment) => !/^\(.+\)$/.test(segment));
    const route = segments.join("/");
    const dynamic = segments.some((segment) => /^\[.+\]$/.test(segment));
    const space = route === "franchise" || route === "franchise/candidature" ? "public"
      : route === "administration" || route.startsWith("administration/") ? "admin"
      : route === "client" || route.startsWith("client/") ? "client"
      : route === "sous-traitant" || route.startsWith("sous-traitant/") ? "provider"
      : route === "franchise" || route.startsWith("franchise/") ? "franchise"
      : file.includes(`${sep}(public)${sep}`) || ["connexion", "indisponible", "rejoindre-reseau"].includes(route) ? "public" : "shared";
    return { route, space, dynamic, file: relative(resolve(pageRoot, "../../../.."), file).split(sep).join("/") };
  });
  return [...pages, ...workspaceRoutes].sort((left, right) => left.route.localeCompare(right.route) || left.space.localeCompare(right.space));
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const routes = visualRouteInventory();
  const duplicates = routes.map(({ route, space }) => `${space}:${route}`).filter((route, index, all) => all.indexOf(route) !== index);
  console.log(JSON.stringify({ total: routes.length, static: routes.filter((row) => !row.dynamic).length,
    dynamic: routes.filter((row) => row.dynamic).length, duplicates,
    bySpace: Object.fromEntries(["public", "shared", "client", "provider", "franchise", "admin"]
      .map((space) => [space, routes.filter((row) => row.space === space).length])) }, null, 2));
}

import { expect, test } from "@playwright/test";
import { visualRouteInventory } from "../../scripts/visual/route-inventory.mjs";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(baseURL).hostname)) {
  throw new Error("Anonymous route boundaries require a local application URL");
}

const spaces = ["shared", "client", "provider", "franchise", "admin"] as const;
const selectedSpace = process.env.E2E_BOUNDARY_SPACE;
if (selectedSpace && !spaces.some((space) => space === selectedSpace)) {
  throw new Error("Unknown anonymous boundary space");
}
const inventory = visualRouteInventory();

for (const locale of ["fr", "ar"] as const) {
  for (const space of spaces) {
    if (selectedSpace && selectedSpace !== space) continue;
    test(`anonymous ${locale} ${space}: every static route denies access`, async ({ page }, testInfo) => {
      test.setTimeout(15 * 60_000);
      const routes = inventory.filter((entry) => entry.space === space && !entry.dynamic);
      const results: Array<{ route: string; outcome: "login" | "denied" | "failed"; status: number | null; detail?: string }> = [];

      for (const { route } of routes) {
        await page.context().clearCookies();
        let status: number | null = null;
        try {
          const response = await page.goto(`/${locale}/${route}`, { waitUntil: "domcontentloaded", timeout: 30_000 });
          status = response?.status() ?? null;
          await expect(async () => {
            const path = new URL(page.url()).pathname;
            if (path === `/${locale}/connexion`) {
              await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 500 });
              return;
            }
            await expect(page.locator(
              '[data-workspace-failure="FORBIDDEN"], [data-workspace-failure="UNAUTHENTICATED"], [data-error-reason="FORBIDDEN"], [data-error-reason="UNAUTHENTICATED"]',
            ).first()).toBeVisible({ timeout: 500 });
          }).toPass({ timeout: 6_000, intervals: [100, 250, 500] });
          results.push({ route, status,
            outcome: new URL(page.url()).pathname === `/${locale}/connexion` ? "login" : "denied" });
        } catch (error) {
          results.push({ route, status, outcome: "failed",
            detail: `${new URL(page.url()).pathname}: ${String(error).split("\n")[0]}`.slice(0, 180) });
        }
      }

      await testInfo.attach("anonymous-route-results.json", {
        body: JSON.stringify({ locale, space, results }, null, 2),
        contentType: "application/json",
      });
      expect(results.filter((result) => result.outcome === "failed"),
        `Unprotected or broken ${space} routes for ${locale}`).toEqual([]);
    });
  }
}

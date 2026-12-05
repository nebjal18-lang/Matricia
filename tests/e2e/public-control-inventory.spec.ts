import { expect, test } from "@playwright/test";
import { visualRouteInventory } from "../../scripts/visual/route-inventory.mjs";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(baseURL).hostname)) {
  throw new Error("Public control inventory requires a local application URL");
}

// The result page requires a completed diagnostic and is exercised by the
// diagnostic journey suite. Dynamic pages require seeded identifiers.
const journeyRoutes = new Set(["diagnostic/resultat"]);
const publicRoutes = visualRouteInventory().filter(
  ({ space, dynamic, route }) => space === "public" && !dynamic && !journeyRoutes.has(route),
);

type Control = { kind: "button" | "link"; name: string; target: string | null; disabled: boolean };

for (const locale of ["fr", "ar"] as const) {
  for (const { route } of publicRoutes) {
    test(`public controls ${locale} /${route}`, async ({ page }, testInfo) => {
      const path = `/${locale}${route ? `/${route}` : ""}`;
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message.split("\n")[0] ?? "page error"));
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response, `No response for ${path}`).not.toBeNull();
      if (route !== "indisponible") expect(response!.status(), `HTTP status for ${path}`).toBeLessThan(400);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

      const controls: Control[] = [];
      for (const button of await page.locator("button:visible").all()) {
        const snapshot = (await button.ariaSnapshot()).split("\n")[0] ?? "";
        controls.push({ kind: "button", name: snapshot, target: await button.getAttribute("type"), disabled: !(await button.isEnabled()) });
      }
      for (const link of await page.locator("a[href]:visible").all()) {
        const snapshot = (await link.ariaSnapshot()).split("\n")[0] ?? "";
        controls.push({ kind: "link", name: snapshot, target: await link.getAttribute("href"), disabled: false });
      }
      await testInfo.attach("public-controls.json", {
        body: JSON.stringify({ path, controls }, null, 2),
        contentType: "application/json",
      });

      for (const control of controls) {
        expect(control.name, `Unnamed ${control.kind} on ${path}`).toMatch(/^-[ ]+[^ ]+[ ]+".+"/u);
        if (control.kind === "link") {
          expect(control.target, `Empty link on ${path}`).toBeTruthy();
          expect(control.target, `Inert or unsafe link on ${path}`).not.toMatch(/^(?:#$|javascript:|undefined$|null$)/iu);
        }
      }
      const width = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
      expect(width.content, `Horizontal overflow on ${path}`).toBeLessThanOrEqual(width.viewport);
      expect(pageErrors, `Browser errors on ${path}`).toEqual([]);
    });
  }
}

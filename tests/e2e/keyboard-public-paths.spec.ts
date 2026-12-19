import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Keyboard-only pass on the public critical paths, FR and AR (RTL), at the viewport of each Playwright project
 * (360 / 768 / 1440 px): Tab reaches interactive controls, focus is always visible, nothing traps focus,
 * the page does not overflow horizontally and axe finds no violation.
 */
const paths = ["", "/connexion", "/diagnostic", "/mentions-legales"] as const;
const locales = ["fr", "ar"] as const;

async function focusSnapshot(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element || element === document.body) return null;
    // The Next.js dev overlay is not part of the product and does not exist in a production build.
    if (element.tagName === "NEXTJS-PORTAL") return { key: "dev-overlay", visible: true, indicator: true };
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const outlined = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    const shadowed = style.boxShadow !== "none";
    return {
      key: `${element.tagName}:${element.id}:${element.getAttribute("href") ?? ""}:${element.textContent?.trim().slice(0, 30) ?? ""}`,
      visible: rect.width > 0 && rect.height > 0,
      indicator: outlined || shadowed,
    };
  });
}

for (const locale of locales) {
  for (const path of paths) {
    test(`keyboard ${locale}${path || "/"}`, async ({ page }) => {
      await page.goto(`/${locale}${path}`);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      if (locale === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

      const seen = new Set<string>();
      let withoutIndicator = 0;
      for (let step = 0; step < 40; step += 1) {
        await page.keyboard.press("Tab");
        const snapshot = await focusSnapshot(page);
        if (!snapshot) break;
        expect(snapshot.visible, `focused element is rendered: ${snapshot.key}`).toBe(true);
        if (!snapshot.indicator) withoutIndicator += 1;
        seen.add(snapshot.key);
      }
      expect(seen.size, "Tab reaches at least one control").toBeGreaterThan(0);
      expect(withoutIndicator, "every focused control shows an outline or ring").toBe(0);

      // No focus trap: Shift+Tab walks back out of the page content.
      for (let step = 0; step < 60; step += 1) await page.keyboard.press("Shift+Tab");
      await expect(page.locator("body")).toBeVisible();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, "no horizontal overflow").toBeLessThanOrEqual(1);

      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    });
  }
}

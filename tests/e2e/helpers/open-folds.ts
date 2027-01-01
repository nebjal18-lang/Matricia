import type { Page } from "@playwright/test";

/** Secondary tools stay folded until needed: a path that uses one opens every fold of the page first. */
export async function openFolds(page: Page): Promise<void> {
  await page.locator("main").first().waitFor();
  await page.locator("main details").evaluateAll((folds) => folds.forEach((fold) => { (fold as HTMLDetailsElement).open = true; }));
}

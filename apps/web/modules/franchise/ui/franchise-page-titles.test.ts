import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { franchiseRouteMetadata, franchiseRouteTitle } from "./franchise-page-titles";

const root = join(__dirname, "../../../app/[locale]/franchise");
function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? pages(path) : name === "page.tsx" ? [path] : [];
  });
}

describe("franchise tab titles", () => {
  it("every franchise page declares its own tab title", () => {
    const files = pages(root);
    expect(files.length).toBeGreaterThan(30);
    for (const file of files) expect(readFileSync(file, "utf8"), file).toMatch(/export (const|async function|function) generateMetadata/);
  });

  it("names sections, sub-pages and catch-all views in FR and AR", async () => {
    expect(franchiseRouteTitle(["qualite", "anomalies"], "fr")).toBe("Qualité");
    expect(franchiseRouteTitle(["fournisseurs", "inviter"], "ar")).toBe("دعوة مهني");
    expect(franchiseRouteTitle(["inconnu"], "fr")).toBe("Espace franchisé");
    await expect(franchiseRouteMetadata()({ params: Promise.resolve({ locale: "ar", slug: ["relances", "pipeline"] }) })).resolves.toEqual({ title: "المتابعات" });
    await expect(franchiseRouteMetadata("regles/nouvelle")({ params: Promise.resolve({ locale: "fr" }) })).resolves.toEqual({ title: "Nouvelle règle" });
  });
});

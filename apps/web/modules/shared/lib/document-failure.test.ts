import { describe,expect,it } from "vitest";
import { documentFailure } from "./document-failure";

const open = (headers: Record<string, string>) => new Request("https://app.test/api/client/documents/x", { headers });

describe("a file that cannot be opened", () => {
  it("keeps the code for a program", async () => {
    const response = documentFailure(open({ accept: "application/json" }), "CLIENT_DOCUMENT_DENIED", 403);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: "CLIENT_DOCUMENT_DENIED" });
  });

  it("speaks to a person in the language of the page they came from, with the other one below", async () => {
    const response = documentFailure(open({ accept: "text/html,application/xhtml+xml", referer: "https://app.test/ar/administration/clients" }), "DOCUMENT_NOT_FOUND", 404);
    const html = await response.text();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(html).toContain('<html lang="ar">');
    expect(html.indexOf("لا يوجد ملف لهذه الوثيقة")).toBeLessThan(html.indexOf("Ce document n’a pas de fichier"));
    expect(html).toContain('href="/ar/tableau-de-bord"');
    expect(html).not.toContain("DOCUMENT_NOT_FOUND");
  });

  it("never repeats what the request sent", async () => {
    const html = await documentFailure(open({ accept: "text/html", referer: "https://app.test/fr/<script>alert(1)</script>" }), "X", 503).text();
    expect(html).not.toContain("<script");
  });
});

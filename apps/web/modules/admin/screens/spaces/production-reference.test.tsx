import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { AdminEnvironmentProvider } from "@/modules/admin/ui/admin-environment";
import { ProductionReference } from "./production-reference";

const show = (production: boolean) => renderToStaticMarkup(<AdminEnvironmentProvider production={production}><ProductionReference locale="fr" /></AdminEnvironmentProvider>);

describe("ProductionReference", () => {
  it("is asked on the live site, with an explanation", () => {
    expect(show(true)).toContain('name="productionAuthorizationReference"');
    expect(show(true)).toContain("Numéro d’accord du changement");
  });

  it("is not shown anywhere else", () => {
    expect(show(false)).toBe("");
  });

  it("stays visible when the environment is unknown", () => {
    expect(renderToStaticMarkup(<ProductionReference locale="ar" />)).toContain("رقم الموافقة على التغيير");
  });
});

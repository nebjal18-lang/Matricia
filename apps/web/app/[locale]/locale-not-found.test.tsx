import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const params = vi.hoisted(() => ({ current: {} as Record<string, string> }));
vi.mock("@/modules/shared/lib/auth/select-workspace", () => ({ selectWorkspace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useParams: () => params.current,
  usePathname: () => "/fr",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/modules/shared/ui/button", () => ({ buttonVariants: () => "button" }));
vi.mock("@/modules/shared/lib/utils", () => ({ cn: (...values: Array<string | undefined>) => values.filter(Boolean).join(" ") }));

import LocaleNotFound from "./not-found";

describe("404 du segment [locale]", () => {
  beforeEach(() => { params.current = {}; });

  it("s'affiche en arabe, de droite à gauche, pour une adresse /ar", () => {
    params.current = { locale: "ar" };
    const html = renderToStaticMarkup(<LocaleNotFound />);
    expect(html).toContain("هذه الصفحة غير متاحة");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('href="/ar/contact"');
    expect(html).not.toContain("Cette page n’est pas disponible");
  });

  it("s'affiche en français pour une adresse /fr", () => {
    params.current = { locale: "fr" };
    const html = renderToStaticMarkup(<LocaleNotFound />);
    expect(html).toContain("Cette page n’est pas disponible");
    expect(html).toContain('href="/fr/contact"');
    expect(html).not.toContain("هذه الصفحة غير متاحة");
  });

  it("retombe sur le français quand la langue est absente ou inconnue", () => {
    for (const current of [{} as Record<string, string>, { locale: "en" }]) {
      params.current = current;
      expect(renderToStaticMarkup(<LocaleNotFound />)).toContain("Cette page n’est pas disponible");
    }
  });
});

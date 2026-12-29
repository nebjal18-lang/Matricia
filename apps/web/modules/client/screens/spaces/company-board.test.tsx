import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompanyBoard, type CompanyFile } from "./company-board";

type Props = ComponentProps<typeof CompanyBoard>;
const file: CompanyFile = { legalName: "Atlas SARL", ice: "ICE-1", activity: "Conseil", address: "Rue 1, Agadir", phone: "0500", email: "a@b.invalid" };
const me = { id: "m1", isCurrentUser: true, status: "Active", active: true, roles: ["Propriétaire client"] };
const base: Props = { locale: "fr", query: "?organizationId=org-1", organizationName: "Atlas", file, profileHref: "/fr/client/onboarding?organizationId=org-1", members: [me], userEmail: "moi@b.invalid", languageHrefs: { fr: "/fr/organisation?organizationId=org-1", ar: "/ar/organisation?organizationId=org-1" } };
const render = (over: Partial<Props> = {}) => renderToStaticMarkup(<CompanyBoard {...base} {...over} />);

describe("CompanyBoard", () => {
  it("shows the real file and working links that keep the organization", () => {
    const html = render({ children: <p>formulaire</p> });
    for (const text of ["Informations de l’organisation", "Atlas SARL", "Rue 1, Agadir", "0500", "ICE-1", "Personnes et rôles", "moi@b.invalid", "Propriétaire client", "formulaire"]) expect(html).toContain(text);
    for (const href of ["/fr/client/onboarding?organizationId=org-1", "/fr/organisation/roles?organizationId=org-1", "/fr/invitations", "/fr/securite/sessions?organizationId=org-1", "/fr/notifications?organizationId=org-1", "/fr/organisation/rattachements?organizationId=org-1", "/ar/organisation?organizationId=org-1"]) expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain("À compléter");
    expect(html).not.toContain('class="client-tabs"');
  });

  it("marks what is missing instead of inventing it", () => {
    const html = render({ file: { ...file, ice: null, address: null } });
    expect(html.match(/À compléter/gu)).toHaveLength(2);
    expect(html).toContain("Votre fiche n’est pas complète");
  });

  it("explains a restricted file and a failed reading without calling the file incomplete", () => {
    expect(render({ file: "restricted", profileHref: undefined })).toContain("visible par le propriétaire et les administrateurs");
    expect(render({ file: "unavailable" })).toContain("momentanément indisponible");
    const neutral = render({ file: "none", profileHref: undefined });
    expect(neutral).toContain("Atlas");
    expect(neutral).not.toMatch(/Raison sociale|À compléter|propriétaire et les administrateurs/u);
  });

  it("limits the list, names nobody else and reports a failure", () => {
    const members = [me, ...Array.from({ length: 5 }, (_, index) => ({ id: `x${index}`, isCurrentUser: false, status: "Invitée", active: false, roles: [] }))];
    const html = render({ members });
    expect(html).toContain("Voir les 2 autres personnes");
    expect(html).toContain("Aucun rôle actif");
    expect(html).toContain("Invitée");
    expect(render({ members: null })).toContain("La liste des personnes est momentanément indisponible.");
  });

  it("is translated in Arabic", () => {
    const html = render({ locale: "ar" });
    expect(html).toContain("لغة عرض فضائكم");
    expect(html).not.toContain("Raison sociale");
  });
});

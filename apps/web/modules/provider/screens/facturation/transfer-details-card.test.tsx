import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MatriciaTransferDetailsCard } from "./transfer-details-card";

const details = { holder: "Matricia Recette SARL", bankName: "Banque Recette", rib: "999999000000000012345601", iban: "MA15999999000000000012345601" };

describe("carte de virement vers Matricia", () => {
  it("affiche titulaire, banque, RIB, IBAN et la règle de référence en français", () => {
    const html = renderToStaticMarkup(<MatriciaTransferDetailsCard locale="fr" details={details} />);
    expect(html).toContain("Régler Matricia par virement");
    expect(html).toContain("Matricia Recette SARL");
    expect(html).toContain("Banque Recette");
    expect(html).toContain("999 999 0000000000123456 01");
    expect(html).toContain("MA15 9999 9900 0000 0000 1234 5601");
    expect(html).toContain("numéro de la facture");
  });

  it("garde les chiffres de gauche à droite dans la version arabe", () => {
    const html = renderToStaticMarkup(<MatriciaTransferDetailsCard locale="ar" details={details} />);
    expect(html).toContain("تسديد مستحقات ماتريسيا بتحويل بنكي");
    expect(html).toContain("رقم الفاتورة");
    expect(html).toMatch(/dir="ltr"[^>]*>999 999 0000000000123456 01</u);
  });

  it("omet l'IBAN quand il n'est pas publié", () => {
    const html = renderToStaticMarkup(<MatriciaTransferDetailsCard locale="fr" details={{ ...details, iban: null }} />);
    expect(html).toContain("999 999 0000000000123456 01");
    expect(html).not.toContain("IBAN");
  });

  it("n'invente aucune valeur et le dit quand rien n'est publié", () => {
    const fr = renderToStaticMarkup(<MatriciaTransferDetailsCard locale="fr" details={null} />);
    expect(fr).toContain("ne sont pas encore publiées");
    expect(fr).not.toMatch(/\d{6}/u);
    const ar = renderToStaticMarkup(<MatriciaTransferDetailsCard locale="ar" details={null} />);
    expect(ar).toContain("لم تُنشر بعد");
    expect(ar).not.toMatch(/\d{6}/u);
  });
});

import { describe, expect, it } from "vitest";
import { buildPublicContact, moroccanInternationalDigits } from "./public-contact";

describe("coordonnées publiques", () => {
  it("reconnaît les formats de numéros marocains", () => {
    expect(moroccanInternationalDigits("+212 6 12 34 56 78")).toBe("212612345678");
    expect(moroccanInternationalDigits("00212612345678")).toBe("212612345678");
    expect(moroccanInternationalDigits("0612345678")).toBe("212612345678");
    expect(moroccanInternationalDigits("0522 00 00 00")).toBe("212522000000");
    expect(moroccanInternationalDigits("+33 1 23 45 67 89")).toBeNull();
    expect(moroccanInternationalDigits("12345")).toBeNull();
  });

  it("construit les liens tel et WhatsApp seulement pour un numéro marocain complet", () => {
    const contact = buildPublicContact({ supportEmail: "contact@example.test", supportPhone: "0612345678", address: "1 rue A", city: "Casablanca" });
    expect(contact).toEqual({
      email: "contact@example.test",
      phoneDisplay: "0612345678",
      phoneHref: "tel:+212612345678",
      whatsappHref: "https://wa.me/212612345678",
      address: "1 rue A, Casablanca",
    });
    const foreign = buildPublicContact({ supportPhone: "+33 1 23 45 67 89" });
    expect(foreign?.phoneHref).toBeNull();
    expect(foreign?.whatsappHref).toBeNull();
    expect(foreign?.phoneDisplay).toBe("+33 1 23 45 67 89");
  });

  it("ignore un e-mail invalide et ne renvoie rien sans donnée", () => {
    expect(buildPublicContact({ supportEmail: "pas un mail" })).toBeNull();
    expect(buildPublicContact({})).toBeNull();
    expect(buildPublicContact(null)).toBeNull();
    expect(buildPublicContact({ supportEmail: "a@b" })).toBeNull();
  });
});

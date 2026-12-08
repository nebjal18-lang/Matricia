import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FilterSelect } from "./filter-select";

const countOccurrences = (html: string, text: string) => html.split(text).length - 1;

describe("FilterSelect", () => {
  it("affiche une seule fois le libellé de l’option vide", () => {
    const html = renderToStaticMarkup(
      <FilterSelect label="Statut" name="statut" placeholder="Tous les statuts" options={[{ value: "DRAFT", label: "Brouillon" }]} />,
    );
    expect(countOccurrences(html, "Tous les statuts")).toBe(1);
    expect(html).toContain('<span class="sr-only">Statut</span>');
    expect(html).toContain(">Tous les statuts</option>");
  });

  it("rend les groupes d’options avec leurs libellés", () => {
    const html = renderToStaticMarkup(
      <FilterSelect
        label="Statut"
        name="statut"
        placeholder="Tous les statuts"
        groups={[{ id: "g1", label: "En cours", options: [{ value: "RFQ_OPEN", label: "Consultation ouverte" }] }]}
      />,
    );
    expect(html).toContain('<optgroup label="En cours">');
    expect(html).toContain('<option value="RFQ_OPEN">Consultation ouverte</option>');
  });

  it("sélectionne la valeur par défaut", () => {
    const html = renderToStaticMarkup(
      <FilterSelect label="Statut" name="statut" placeholder="Tous" defaultValue="DRAFT" options={[{ value: "DRAFT", label: "Brouillon" }]} />,
    );
    expect(html).toMatch(/<option value="DRAFT" selected="">Brouillon<\/option>/);
  });
});

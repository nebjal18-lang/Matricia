import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { WizardActions, WizardProgress, WizardStep } from "./wizard";

const labels = { stepsLabel: "Étapes", stepOf: "Étape {current} sur {total}", previous: "Précédent", next: "Suivant" };

it("marks the current step and numbers the progress", () => {
  const html = renderToStaticMarkup(<WizardProgress labels={labels} titles={["A", "B", "C"]} step={1} onSelect={() => {}} />);
  expect(html).toContain("Étape 2 sur 3 · B");
  expect((html.match(/aria-current="step"/g) ?? []).length).toBe(1);
  expect((html.match(/<button\b/g) ?? []).length).toBe(3);
});

it("keeps hidden steps in the markup so one submit sends every field", () => {
  const html = renderToStaticMarkup(<><WizardStep index={0} step={1}><input name="a" /></WizardStep><WizardStep index={1} step={1}><input name="b" /></WizardStep></>);
  expect(html).toContain('name="a"');
  expect((html.match(/<section[^>]*\shidden=""/g) ?? []).length).toBe(1);
});

it("offers Next before the end and the submit child only on the last step", () => {
  const submit = <button type="submit">Envoyer</button>;
  const first = renderToStaticMarkup(<WizardActions labels={labels} step={0} total={3} onGo={() => {}}>{submit}</WizardActions>);
  expect(first).toContain("Suivant");
  expect(first).not.toContain("Précédent");
  expect(first).not.toContain("Envoyer");
  const last = renderToStaticMarkup(<WizardActions labels={labels} step={2} total={3} onGo={() => {}}>{submit}</WizardActions>);
  expect(last).toContain("Précédent");
  expect(last).not.toContain("Suivant");
  expect(last).toContain("Envoyer");
});

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrediagnosticRules } from "./types";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..", "..");

/** Rules v1 as generated from the validated documents. */
export const rulesV1 = JSON.parse(readFileSync(join(here, "..", "rules", "prediagnostic-rules-v1.json"), "utf8")) as PrediagnosticRules;

/** Library code -> service codes, from the catalogue source (services.csv). */
export function catalogueServices(): Map<string, string[]> {
  const lines = readFileSync(join(repo, "catalogue", "Matricia_Catalogue_Metier_V1", "services.csv"), "utf8").replace(/^﻿/, "").split(/\r?\n/).slice(1);
  const catalogue = new Map<string, string[]>();
  for (const line of lines) {
    const [library, , code] = line.split(",");
    if (!library || !code) continue;
    catalogue.set(library, [...(catalogue.get(library) ?? []), code]);
  }
  return catalogue;
}

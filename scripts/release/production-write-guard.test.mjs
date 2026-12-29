import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { assertProductionWriteAllowed } from "../production-write-guard.mjs";

const root = resolve(import.meta.dirname, "..", "..");
const reference = "abcdefghijklmnopqrst";
const metadata = { project_ref: reference, holds_production_data: true };
const remote = [`https://${reference}.supabase.co`];
const local = ["http://127.0.0.1:54321", "postgresql://postgres@127.0.0.1:54322/postgres", ""];

test("une écriture distante vers la production est refusée par défaut", () => {
  assert.throws(() => assertProductionWriteAllowed(metadata, remote, {}), /PRODUCTION_WRITE_REFUSED/);
  assert.throws(() => assertProductionWriteAllowed(metadata, [`postgresql://postgres.${reference}@pooler.invalid:5432/postgres`], {}), /PRODUCTION_WRITE_REFUSED/);
  assert.throws(() => assertProductionWriteAllowed(metadata, remote, { MATRICIA_ALLOW_PRODUCTION_WRITE: "true" }), /PRODUCTION_WRITE_REFUSED/);
});

test("la base locale et une autorisation explicite passent", () => {
  assert.doesNotThrow(() => assertProductionWriteAllowed(metadata, local, {}));
  assert.doesNotThrow(() => assertProductionWriteAllowed(metadata, remote, { MATRICIA_ALLOW_PRODUCTION_WRITE: reference }));
  assert.doesNotThrow(() => assertProductionWriteAllowed({ project_ref: reference }, remote, {}));
});

test("le dépôt déclare que son projet distant contient la production", async () => {
  const declared = JSON.parse(await readFile(resolve(root, "supabase", "project-metadata.json"), "utf8"));
  assert.equal(declared.holds_production_data, true);
});

test("tout script capable d'écrire sur le projet distant appelle le verrou", async () => {
  const scripts = (await readdir(resolve(root, "scripts"), { recursive: true }))
    .filter((name) => /\.(mjs|ts)$/.test(name) && !/\.test\.|\.d\.ts$/.test(name));
  const unguarded = [];
  for (const name of scripts) {
    const source = await readFile(resolve(root, "scripts", name), "utf8");
    // Toute connexion à la base ou à l'API d'administration ouverte depuis .env.local peut écrire :
    // seule une transaction déclarée en lecture seule est dispensée du verrou.
    const connects = /\bpostgres\(|\bnew\s+(?:pg\.)?(?:Client|Pool)\b|\bcreateClient\(/.test(source);
    const readOnly = source.includes("set transaction read only");
    if (source.includes(".env.local") && connects && !readOnly && !source.includes("assertProductionWriteAllowed(")) unguarded.push(name);
  }
  assert.deepEqual(unguarded, []);
});

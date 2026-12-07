#!/usr/bin/env node
// Writes supabase/migrations/20261206190000_prediagnostic_rules_v1.sql with rules v1 embedded.
// Run after scripts/prediagnostic/build-rules-v1.mjs: node scripts/prediagnostic/build-migration-v1.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const rules = JSON.stringify(JSON.parse(readFileSync(join(root, "packages", "prediagnostic-engine", "rules", "prediagnostic-rules-v1.json"), "utf8")));
const delimiter = "$rules$";
if (rules.includes(delimiter)) throw new Error("Rules contain the SQL delimiter");
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "prediagnostic-rules-v1.sql.template"), "utf8");
const sql = template.replace("__RULES_V1__", () => `${delimiter}${rules}${delimiter}`);
writeFileSync(join(root, "supabase", "migrations", "20261206190000_prediagnostic_rules_v1.sql"), sql);
console.log(`20261206190000_prediagnostic_rules_v1.sql: ${sql.length} characters`);

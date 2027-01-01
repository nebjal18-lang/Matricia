import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

// Une directive « use client » ou « use server » placée après un import casse la
// compilation de la page. Ni la vérification de types ni le lint ne le voient.
const root = resolve(import.meta.dirname, "../..");
const leadingComments = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/u;
const directive = /(^|[;\n}])\s*(['"])use (?:client|server)\2[ \t]*(?:;|\r?\n)/u;

function hasMisplacedDirective(source) {
  const code = source.replace(/^\uFEFF/u, "").replace(leadingComments, "");
  if (/^(['"])use (?:client|server)\1/u.test(code)) return false;
  const match = directive.exec(code);
  // Après une accolade ouvrante, la directive appartient à une fonction : elle est valide.
  return match !== null && !/\{\s*$/u.test(code.slice(0, match.index + match[1].length));
}

test("une directive placée après un import est détectée", () => {
  assert.equal(hasMisplacedDirective('import a from "a";\n"use client";\n'), true);
  assert.equal(hasMisplacedDirective('import a from "a";"use client";import b from "b";'), true);
  assert.equal(hasMisplacedDirective('// note\n"use client";\nimport a from "a";\n'), false);
  assert.equal(hasMisplacedDirective('export async function f() {\n  "use server";\n}\n'), false);
});

test("aucune page ni action ne place sa directive après un import", () => {
  const files = execFileSync("git", ["ls-files", "apps", "packages"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 })
    .split("\n")
    .filter((file) => /\.(?:ts|tsx)$/u.test(file) && !/\.test\.tsx?$/u.test(file))
    // A file removed but not committed yet is still listed by Git.
    .filter((file) => existsSync(resolve(root, file)));
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((file) => hasMisplacedDirective(readFileSync(resolve(root, file), "utf8"))), []);
});

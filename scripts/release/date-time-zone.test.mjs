// Every date shown by the web app must name its time zone. Without it, the server (UTC once
// hosted) and the browser (Morocco) print different values: wrong hours and hydration errors.
// Moroccan dates use formatDateCasablanca, formatDateTimeCasablanca or casablancaDateFormat
// (modules/shared/lib/format/display.ts). Never the host "Africa/Casablanca" zone: a server or
// browser with a timezone database older than the 20/09/2026 return to GMT is one hour off.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
// Unused calendar primitive: its value is a data attribute, never displayed.
const ignored = new Set(['modules/shared/ui/calendar.tsx']);

function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' || entry.name === '.next' ? [] : sources(path);
    return /\.tsx?$/u.test(entry.name) && !/\.test\./u.test(entry.name) ? [path] : [];
  });
}

/** Text of the call that starts at `open` (just after its opening parenthesis). */
function argumentsFrom(text, open) {
  let depth = 1;
  let end = open;
  while (end < text.length && depth) {
    if (text[end] === '(') depth += 1;
    else if (text[end] === ')') depth -= 1;
    end += 1;
  }
  return text.slice(open, end - 1);
}

export function datesWithoutTimeZone(text) {
  const calls = /Intl\.DateTimeFormat\s*\(|\.toLocale(?:Date|Time)String\s*\(|new Date\((?:[^()]|\([^()]*\))*\)\.toLocaleString\s*\(/gu;
  const lines = [];
  for (let match = calls.exec(text); match; match = calls.exec(text)) {
    if (!/timeZone/u.test(argumentsFrom(text, calls.lastIndex))) lines.push(text.slice(0, match.index).split('\n').length);
  }
  return lines;
}

const hostCasablanca = /\btimeZone\s*:\s*(["'])Africa\/Casablanca\1/u;

test('no screen reads Morocco time from the host timezone database', () => {
  assert.match('{ timeZone: "Africa/Casablanca" }', hostCasablanca);
  const offenders = [...sources(join(web, 'app')), ...sources(join(web, 'modules'))]
    .filter((path) => hostCasablanca.test(readFileSync(path, 'utf8')))
    .map((path) => relative(web, path).replaceAll('\\', '/'));
  assert.deepEqual(offenders, []);
});

test('the rule detects each unsafe form and accepts a named time zone', () => {
  assert.deepEqual(datesWithoutTimeZone('new Date(value).toLocaleString(locale)'), [1]);
  assert.deepEqual(datesWithoutTimeZone('day.toLocaleDateString()'), [1]);
  assert.deepEqual(datesWithoutTimeZone('new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium" })'), [1]);
  assert.deepEqual(datesWithoutTimeZone('new Intl.DateTimeFormat("fr-MA", { timeZone: "Africa/Casablanca" })'), []);
  assert.deepEqual(datesWithoutTimeZone('amount.toLocaleString("fr-MA")'), []);
});

test('no screen formats a date without naming its time zone', () => {
  const offenders = [...sources(join(web, 'app')), ...sources(join(web, 'modules'))].flatMap((path) => {
    const name = relative(web, path).replaceAll('\\', '/');
    return ignored.has(name) ? [] : datesWithoutTimeZone(readFileSync(path, 'utf8')).map((line) => `${name}:${line}`);
  });
  assert.deepEqual(offenders, []);
});

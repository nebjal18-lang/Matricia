// The localized 404 shows the public header and footer also inside workspaces, where
// (public)/experience.css is not loaded (on purpose: it must not weigh on those routes).
// app/[locale]/not-found.css therefore carries a scoped copy of their rules. This test
// fails when the copy misses a rule or a declaration of the source.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../../apps/web/app/[locale]/', import.meta.url));
const chrome = /\.premium-[\w-]+|\.public-footer|\.public-path-art|\.public-ribbon|\.journey-script[\w-]*|\.rtl-mirror/u;
// Variants of the home and diagnostic pages never apply to a 404.
const variant = /on-home|home-premium|diagnostic-premium|journey-home|journey-shell/u;

function blocks(css) {
  const found = [];
  let index = 0;
  while (index < css.length) {
    const open = css.indexOf('{', index);
    if (open < 0) break;
    const selector = css.slice(index, open).replace(/\/\*[\s\S]*?\*\//gu, '').trim();
    let depth = 1;
    let end = open + 1;
    while (end < css.length && depth) {
      if (css[end] === '{') depth += 1;
      else if (css[end] === '}') depth -= 1;
      end += 1;
    }
    found.push([selector, css.slice(open + 1, end - 1)]);
    index = end;
  }
  return found;
}

/** Every `condition | selector | declaration` triple, one selector at a time. */
function rules(css, condition = '') {
  return blocks(css.replaceAll('\r\n', '\n')).flatMap(([selector, body]) => {
    if (selector.startsWith('@media')) return rules(body, selector.replaceAll(' ', ''));
    if (selector.startsWith('@')) return [];
    return selector.split(/,(?![^()]*\))/u).flatMap((single) => body.split(';')
      .map((declaration) => declaration.replace(/\s+/gu, ' ').trim())
      .filter(Boolean)
      .map((declaration) => [condition, single.trim().replace(/\s+/gu, ' '), declaration]));
  });
}

const scoped = (selector) => selector.startsWith('[dir=rtl] ')
  ? `[dir=rtl].not-found-root ${selector.slice('[dir=rtl] '.length)}`
  : `.not-found-root ${selector}`;

test('the 404 carries every header and footer rule of the public pages', () => {
  const source = rules(readFileSync(`${app}(public)/experience.css`, 'utf8'))
    .filter(([, selector]) => chrome.test(selector) && !variant.test(selector));
  const copy = new Set(rules(readFileSync(`${app}not-found.css`, 'utf8')).map((rule) => rule.join(' | ')));
  assert.ok(source.length > 40, 'the public chrome rules were not found');
  const missing = source.map(([condition, selector, declaration]) => [condition, scoped(selector), declaration].join(' | '))
    .filter((rule) => !copy.has(rule));
  assert.deepEqual(missing, []);
});

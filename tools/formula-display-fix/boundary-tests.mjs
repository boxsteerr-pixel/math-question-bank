// FORMULA-03 / FORMULA-08 parser boundary and safe-fallback tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outputPath = process.argv[2] || path.join(repo, 'reports/formula-display-fix/boundary-tests.json');
const {formatMath} = await import(pathToFileURL(path.join(repo, 'docs/releases/v72/js/formatMath.js')).href);

const visible = html => html
  .replace(/<small class="math-fallback-label">[\s\S]*?<\/small>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");

const validCases = [
  {name: 'negative-fraction', source: '-1/2*x', expect: {fractions: 1}},
  {name: 'mixed-number', source: '-[+(-3 2/3)]', expect: {mixed: 1, fractions: 1}},
  {name: 'compound-fraction', source: '[(x+2y)^2-(x+y)(3x-y)-5y^2]÷(-1/2*x)', expect: {fractions: 1, exponents: 2, division: 1}},
  {name: 'square-brackets', source: '[a/b]', expect: {fractions: 1}},
  {name: 'curly-brackets', source: '{a/b}', expect: {fractions: 1}},
  {name: 'absolute-value', source: '(|x|-1)/((x-2)(x+1))', expect: {fractions: 1}},
  {name: 'implicit-multiplication', source: '1/3a^2+1/2b^2', expect: {fractions: 2, exponents: 2}},
  {name: 'exponent-group', source: 'x^(2m+n)', expect: {exponents: 1}},
  {name: 'exponent-negative', source: 'x^-2', expect: {exponents: 1}},
  {name: 'pi-denominator', source: '(y-5)/π', expect: {fractions: 1}},
  {name: 'blank-box', source: '1/(x+1)=□/(2*(x+1))', expect: {fractions: 2}},
  {name: 'division-product', source: '(-a^2*b)^3÷ab', expect: {fractions: 0, exponents: 2, division: 1}},
  {name: 'explicit-multiplication', source: '(-5/13)^2025*(-2又3/5)^2024', expect: {fractions: 2, mixed: 1, exponents: 2}},
];

const results = [];
for (const item of validCases) {
  const html = formatMath(item.source);
  const text = visible(html);
  const checks = {
    noFallback: !html.includes('math-fallback-label'),
    noStar: !text.includes('*'),
    noCaret: !text.includes('^'),
    fractions: (html.match(/class="math-fraction"/g) || []).length === (item.expect.fractions || 0),
    division: (text.match(/÷/g) || []).length === (item.expect.division || 0),
    mixed: (html.match(/class="math-mixed"/g) || []).length === (item.expect.mixed || 0),
    exponents: (html.match(/class="math-exponent"/g) || []).length === (item.expect.exponents || 0),
  };
  const pass = Object.values(checks).every(Boolean);
  results.push({...item, html, visible: text, checks, pass});
  assert.ok(pass, `${item.name}: ${JSON.stringify(checks)} html=${html}`);
}

const safetyCases = [
  {name: 'html-escaping', source: '<img src=x onerror=alert(1)>', forbidden: ['<img', '<script', ' onerror="']},
  {name: 'unresolved-preserves-input', source: 'a//b', required: ['a', '/', '/', 'b']},
];
for (const item of safetyCases) {
  const html = formatMath(item.source);
  const checks = {
    noRawInjection: !/<(?:img|script)\b/i.test(html),
    escapedAngle: item.name !== 'html-escaping' || html.includes('&lt;'),
    requiredPreserved: (item.required || []).every(token => html.includes(token) || visible(html).includes(token)),
    safeFallback: !html.includes('<script') && !html.includes('javascript:'),
  };
  const pass = Object.values(checks).every(Boolean);
  results.push({...item, html, visible: visible(html), checks, pass});
  assert.ok(pass, `${item.name}: ${JSON.stringify(checks)}`);
}

const report = {testedAt: new Date().toISOString(), total: results.length, passed: results.filter(r => r.pass).length, results};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(`FORMULA-03/08: ${report.passed}/${report.total} passed -> ${outputPath}`);

// Export {source, oldHtml, newHtml} triples for every display field, with a mechanical
// HTML -> linear text mapping that does NOT reuse parser logic (tag stripping only).
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const [oldModulePath, newModulePath, dataDir, outPath] = process.argv.slice(2);
const {formatMath: oldFormatMath, questionText: oldQuestionText} = await import(pathToFileURL(oldModulePath).href);
const {formatMath: newFormatMath, questionText: newQuestionText} = await import(pathToFileURL(newModulePath).href);

const questions = JSON.parse(fs.readFileSync(dataDir + '/questions.json', 'utf8'));
const explanations = JSON.parse(fs.readFileSync(dataDir + '/explanations.json', 'utf8')).entries;
const originals = JSON.parse(fs.readFileSync(dataDir + '/original-explanations.json', 'utf8')).entries;

// Mechanical DOM->linear mapping: decode entities, stack fraction spans -> (num)/(den),
// <sup>/<sub> handled by renderer already as text, strip all other tags, collapse spaces.
function htmlToLinear(html) {
  let s = String(html ?? '');
  for (let guard = 0; guard < 6; guard++) {
    const before = s;
    s = s
      .replace(/<span class="math-fraction"[^>]*>\s*<span class="math-numerator"[^>]*>([\s\S]*?)<\/span>\s*<span class="math-denominator"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/g, (_m, n, d) => `(${n})/(${d})`)
      .replace(/<span class="frac"[^>]*>\s*<sup[^>]*>([\s\S]*?)<\/sup>\s*<i><\/i>\s*<sub[^>]*>([\s\S]*?)<\/sub>\s*<\/span>/g, (_m, n, d) => `(${n})/(${d})`)
      .replace(/<sup[^>]*>([\s\S]*?)<\/sup>/g, '^$1')
      .replace(/<sub[^>]*>([\s\S]*?)<\/sub>/g, '$1');
    if (s === before) break;
  }
  s = s
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ');
  return s.trim();
}

function* strings(value, path) {
  if (value == null) return;
  if (typeof value === 'string') yield [path, value];
  else if (Array.isArray(value)) for (let i = 0; i < value.length; i++) yield* strings(value[i], `${path}[${i}]`);
  else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* strings(v, `${path}.${k}`);
}

// Only fields the app actually renders through formatMath (verified against app.js call sites).
const VISIBLE = new Set([
  'question.question', 'question.displayQuestion', 'question.answer', 'question.displayAnswer',
  'explanation.hint', 'explanation.steps', 'explanation.finalAnswer', 'explanation.commonMistakes', 'explanation.methodSummary',
  'originalExplanation.body', 'originalExplanation.sections',
]);

const records = [];
for (const q of questions) {
  const e = explanations.find(x => x.questionId === q.id) || {};
  const o = originals.find(x => x.questionId === q.id) || {};
  const areas = {question: q, explanation: e, originalExplanation: o};
  for (const [area, obj] of Object.entries(areas)) {
    for (const [field, value] of strings(obj, area)) {
      const base = field.split('[')[0].split('.').slice(0, 2).join('.');
      const visible = VISIBLE.has(base) || VISIBLE.has(field) ||
        base.startsWith('question.options') || base.startsWith('originalExplanation.sections');
      if (!visible) continue;
      const src = value;
      const oldLinear = htmlToLinear(oldFormatMath(src));
      const newLinear = htmlToLinear(newFormatMath(src));
      if (oldLinear !== newLinear) records.push({id: q.id, area, field, src, oldLinear, newLinear});
    }
  }
  // questionText integration check (entry point used by app pages)
  const a = htmlToLinear(oldQuestionText(q)), b = htmlToLinear(newQuestionText(q));
  if (a !== b) records.push({id: q.id, area: 'questionText', field: 'questionText', src: newQuestionText(q), oldLinear: a, newLinear: b});
}
fs.writeFileSync(outPath, JSON.stringify({count: records.length, records}, null, 1), 'utf8');
console.log('changed-field triples:', records.length);

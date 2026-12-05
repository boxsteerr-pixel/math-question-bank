// Read-only formula display scanner. Usage:
// node tools/formula-display-fix/scan-formula.mjs <formatMath.js> <output.json>
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [formatPath, outputPath] = process.argv.slice(2);
if (!formatPath || !outputPath) {
  console.error('usage: node scan-formula.mjs <formatMath.js> <output.json>');
  process.exit(2);
}

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {formatMath, questionText} = await import(pathToFileURL(path.resolve(formatPath)).href);
const readJson = p => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
const questions = readJson('docs/releases/v71/data/questions.json');
const explanations = readJson('docs/releases/v71/data/explanations.json').entries;
const originals = readJson('docs/releases/v71/data/original-explanations.json').entries;

const stripTags = html => html
  .replace(/<small class="math-fallback-label">[\s\S]*?<\/small>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#94;/g, '^');

function inspect(raw, context) {
  const source = String(raw ?? '');
  const html = formatMath(source);
  const visible = stripTags(html);
  const issues = [];
  if (/class="math-linear"/.test(html) || /class="math-fallback-label"/.test(html)) issues.push('linear-fallback');
  if (/\*/.test(visible)) issues.push('visible-star');
  if (/\^/.test(visible)) issues.push('visible-caret');
  if (/\//.test(visible) && /[0-9A-Za-z()[\]{}|π□]/.test(source)) issues.push('visible-slash');
  if ((/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(source) || /\^/.test(source)) && /[⁰¹²³⁴⁵⁶⁷⁸⁹^]/.test(visible)) issues.push('visible-exponent-marker');
  return {...context, source, html, visible, issues};
}

const records = {};
function add(id, area, result) {
  if (!result.issues.length) return;
  const record = (records[id] ??= {});
  (record[area] ??= []).push(result);
}

for (const q of questions) {
  add(q.id, 'stem', inspect(questionText(q), {field: 'stem'}));
  add(q.id, 'answer', inspect(Array.isArray(q.answer) ? q.answer.join('；') : q.answer, {field: 'answer'}));
  if (Array.isArray(q.options)) for (const option of q.options) {
    if (typeof option?.text === 'string') add(q.id, 'option', inspect(option.text, {field: `option:${option.id}`}));
  }
}

const expById = new Map(explanations.map(e => [e.questionId, e]));
for (const [id, e] of expById) {
  for (const field of ['hint', 'methodSummary']) {
    if (typeof e[field] === 'string') add(id, 'ai', inspect(e[field], {field}));
  }
  for (const field of ['steps', 'commonMistakes']) {
    if (Array.isArray(e[field])) e[field].forEach((v, i) => {
      if (typeof v === 'string') add(id, 'ai', inspect(v, {field: `${field}[${i}]`}));
    });
  }
  if (e.finalAnswer != null) add(id, 'ai', inspect(Array.isArray(e.finalAnswer) ? e.finalAnswer.join('；') : e.finalAnswer, {field: 'finalAnswer'}));
}

for (const e of originals) {
  const id = e.questionId;
  if (typeof e.body === 'string') {
    const transform = e.v071Original ? v => v : v => v.replace(/\^\(([+-]?\d+)\)/g, '^$1');
    e.body.split(/\n+/).forEach((line, i) => add(id, 'original-body', inspect(transform(line), {field: `body:${i}`})));
  }
  (e.sections || []).forEach((section, si) => {
    (section.lines || []).forEach((line, li) => {
      line.forEach((part, pi) => {
        if (part.kind === 'math') {
          const value = String(part.value || '').replace(/\^\(([+-]?\d+)\)/g, '^$1');
          add(id, 'original-part', inspect(value, {field: `sections[${si}][${li}][${pi}].math`}));
        }
        // Structured fraction and text parts use dedicated renderers in app.js; no formatMath call.
      });
    });
  });
}

const affected = Object.keys(records).sort();
const counts = {};
for (const id of affected) for (const [area, items] of Object.entries(records[id])) {
  counts[area] ??= {questions: 0, fields: 0};
  counts[area].questions++;
  counts[area].fields += items.length;
}

const result = {
  formatPath: path.resolve(formatPath),
  questionCount: questions.length,
  affectedQuestionCount: affected.length,
  counts,
  affected,
  records,
};
fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify({affectedQuestionCount: affected.length, counts, affected}, null, 2));

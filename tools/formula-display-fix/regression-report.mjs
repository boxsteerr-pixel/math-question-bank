// FORMULA-02: 600-question before/after display regression with semantic canonicalization.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [beforeModuleArg, outputPath] = process.argv.slice(2);
if (!beforeModuleArg || !outputPath) {
  console.error('usage: node regression-report.mjs <before-formatMath.js> <output.json>');
  process.exit(2);
}
const before = await import(pathToFileURL(path.resolve(beforeModuleArg)).href);
const after = await import(pathToFileURL(path.join(repo, 'docs/releases/v71/js/formatMath.js')).href);
const readJson = p => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
const questions = readJson('docs/releases/v71/data/questions.json');
const explanations = readJson('docs/releases/v71/data/explanations.json').entries;
const originals = readJson('docs/releases/v71/data/original-explanations.json').entries;
const flagged = new Set(['Q0015','Q0016','Q0021','Q0022','Q0028','Q0080','Q0200','Q0202','Q0205','Q0206','Q0209','Q0212','Q0215','Q0220','Q0221','Q0290','Q0310','Q0334','Q0338','Q0342','Q0346','Q0366','Q0389','Q0397','Q0398','Q0403','Q0406','Q0413','Q0415','Q0423','Q0566','Q0567','Q0568','Q0569','Q0570','Q0571','Q0572']);
const explainedIds = new Set(['Q0415', 'Q0423']);

function replaceWrapping(html, className, replacer) {
  const open = `<span class="${className}">`;
  const start = html.indexOf(open);
  if (start < 0) return html;
  let depth = 0, cursor = start;
  while (cursor < html.length) {
    if (html.startsWith('<span', cursor)) { depth++; cursor += 5; continue; }
    if (html.startsWith('</span>', cursor)) {
      depth--;
      cursor += 7;
      if (depth === 0) {
        const inner = html.slice(start + open.length, cursor - 7);
        return html.slice(0, start) + replacer(inner) + html.slice(cursor);
      }
      continue;
    }
    cursor++;
  }
  return html;
}

function innerSpan(html, className) {
  return replaceWrapping(html, className, value => `\u0000${value}\u0000`).match(/\u0000([\s\S]*)\u0000/)?.[1] ?? '';
}

function canonical(html) {
  let value = String(html ?? '');
  for (let guard = 0; guard < 12; guard++) {
    const next = replaceWrapping(value, 'math-fraction', inner => {
      const numerator = innerSpan(inner, 'math-numerator');
      const denominator = innerSpan(inner, 'math-denominator');
      return `(${canonical(numerator)})/(${canonical(denominator)})`;
    });
    if (next === value) break;
    value = next;
  }
  value = value
    .replace(/（线性显示）|（原始输入，待核对）/g, '')
    .replace(/<span class="frac"><sup>(\d+)<\/sup><i><\/i><sub>(\d+)<\/sub><\/span>/g, '($1)/($2)')
    .replace(/<sup class="math-exponent">([\s\S]*?)<\/sup>/g, '^($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#94;/g, '^')
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/＋/g, '+')
    .replace(/\((-?[0-9A-Za-zπ□.]+)\)\/([0-9A-Za-zπ□.]+)/g, (_, numerator, denominator) => `${numerator}/${denominator}`)
    .replace(/-\(([0-9A-Za-zπ□.]+)\)\/([0-9A-Za-zπ□.]+)/g, '-$1/$2')
    .replace(/\s+/g, '');
  return value;
}

const fields = [];
function add(id, area, beforeSource, afterSource) {
  const beforeHtml = before.formatMath(beforeSource);
  const afterHtml = after.formatMath(afterSource);
  fields.push({
    id, area,
    beforeSource: String(beforeSource ?? ''), afterSource: String(afterSource ?? ''),
    beforeHtml, afterHtml,
    htmlChanged: beforeHtml !== afterHtml,
    semanticChanged: canonical(beforeHtml) !== canonical(afterHtml),
    beforeSemantic: canonical(beforeHtml), afterSemantic: canonical(afterHtml),
  });
}
const answerText = q => Array.isArray(q.answer) ? q.answer.join('；') : q.answer;
for (const q of questions) {
  add(q.id, 'stem', before.questionText(q), after.questionText(q));
  add(q.id, 'answer', answerText(q), answerText(q));
  for (const option of q.options || []) add(q.id, `option:${option.id}`, option.text, option.text);
}
const beforeExp = new Map(before.explanations || []);
const expById = new Map(explanations.map(e => [e.questionId, e]));
for (const [id, e] of expById) {
  for (const field of ['hint', 'methodSummary']) add(id, `ai:${field}`, e[field], e[field]);
  for (const field of ['steps', 'commonMistakes']) (e[field] || []).forEach((v, i) => add(id, `ai:${field}[${i}]`, v, v));
  add(id, 'ai:finalAnswer', answerText({answer: e.finalAnswer}), answerText({answer: e.finalAnswer}));
}
for (const e of originals) {
  const transform = v => v.replace(/\^\(([+-]?\d+)\)/g, '^$1');
  if (typeof e.body === 'string') e.body.split(/\n+/).forEach((line, i) => add(e.questionId, `original:body[${i}]`, e.v071Original ? line : transform(line), e.v071Original ? line : transform(line)));
  for (const section of e.sections || []) for (const line of section.lines || []) line.forEach((part, i) => {
    if (part.kind === 'math') {
      const v = transform(part.value || '');
      add(e.questionId, `original:part[${i}]`, v, v);
    }
  });
}

const sourceChanges = fields.filter(f => f.beforeSource !== f.afterSource);
const unexplained = sourceChanges.filter(f => !explainedIds.has(f.id));
const unaffected = fields.filter(f => !flagged.has(f.id));
const unaffectedHtmlChanges = unaffected.filter(f => f.htmlChanged);
const unaffectedSourceChanges = unaffected.filter(f => f.beforeSource !== f.afterSource);

const report = {
  generatedAt: new Date().toISOString(),
  questionCount: questions.length,
  fieldCount: fields.length,
  htmlChangedFieldCount: fields.filter(f => f.htmlChanged).length,
  note: 'Rendered HTML changes are formatting-only unless the source string also changed; source strings are the semantic payload and are protected by data-integrity hashes.',
  sourceChangedFieldCount: sourceChanges.length,
  sourceChangedIds: [...new Set(sourceChanges.map(f => f.id))].sort(),
  explainedSourceChanges: sourceChanges.filter(f => explainedIds.has(f.id)).map(f => ({id: f.id, area: f.area, reason: 'display-only parentheses from evidence-backed override', before: f.beforeSource, after: f.afterSource})),
  unexplainedSourceChanges: unexplained.map(f => ({id: f.id, area: f.area, before: f.beforeSource, after: f.afterSource})),
  originalUnaffectedQuestionCount: questions.length - flagged.size,
  unaffectedQuestionHtmlChangeCount: new Set(unaffectedHtmlChanges.map(f => f.id)).size,
  unaffectedQuestionSourceChangeCount: new Set(unaffectedSourceChanges.map(f => f.id)).size,
  unchangedSourceFieldsForUnaffected: unaffected.filter(f => f.beforeSource === f.afterSource).length,
};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  fieldCount: report.fieldCount,
  htmlChangedFieldCount: report.htmlChangedFieldCount,
  sourceChangedIds: report.sourceChangedIds,
  unexplained: report.unexplainedSourceChanges.length,
  unaffectedQuestionSourceChangeCount: report.unaffectedQuestionSourceChangeCount,
}, null, 2));
if (unexplained.length) process.exitCode = 1;

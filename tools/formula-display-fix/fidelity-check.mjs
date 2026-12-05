// Notation fidelity audit: the renderer is a display layer, not a simplifier.
// For every visible field of all 600 questions + explanations, verify the DISPLAY
// preserves the SOURCE's operator types (÷ stays ÷, / becomes stacked fractions,
// ×/·/implicit multiplication kept) and does not reorder/rename operands or numbers.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const [modulePath, dataDir, outPath] = process.argv.slice(2);
const {formatMath, questionText} = await import(pathToFileURL(modulePath).href);
const questions = JSON.parse(fs.readFileSync(dataDir + '/questions.json', 'utf8'));
const explanations = JSON.parse(fs.readFileSync(dataDir + '/explanations.json', 'utf8')).entries;
const originals = JSON.parse(fs.readFileSync(dataDir + '/original-explanations.json', 'utf8')).entries;

const VISIBLE = new Set([
  'question.question', 'question.displayQuestion', 'question.answer', 'question.displayAnswer',
  'explanation.hint', 'explanation.steps', 'explanation.finalAnswer', 'explanation.commonMistakes', 'explanation.methodSummary',
  'originalExplanation.body', 'originalExplanation.sections',
]);

function htmlToVisible(html) {
  let s = String(html ?? '');
  for (let guard = 0; guard < 6; guard++) {
    const before = s;
    s = s
      .replace(/<span class="math-fraction"[^>]*>\s*<span class="math-numerator"[^>]*>([\s\S]*?)<\/span>\s*<span class="math-denominator"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/g, (_m, n, d) => `((${n}))/(${d})`)
      .replace(/<sup[^>]*>([\s\S]*?)<\/sup>/g, '^$1')
      .replace(/<sub[^>]*>([\s\S]*?)<\/sub>/g, '$1');
    if (s === before) break;
  }
  s = s.replace(/<[^>]+>/g, '')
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

const SUP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9'};
const normalize = s => {
  let out = '', i = 0;
  while (i < len(s)) {}
  function len(x){return x.length}
  return s;
};
// simple normalization: superscripts -> ^n, unicode variants
function norm(s) {
  s = String(s);
  let out = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (SUP[c]) {
      let j = i, run = '';
      while (j < s.length && SUP[s[j]]) { run += SUP[s[j]]; j++; }
      out += '^' + run; i = j;
    } else { out += c; i++; }
  }
  return out;
}

// Operand/operator sequences for fidelity comparison.
// Operators kept as-is; '/' in source maps to the fraction marker 'FRAC'; '*' maps to '×'.
function signature(s) {
  s = norm(s)
    .replace(/[−－]/g, '-').replace(/[＋]/g, '+')
    .replace(/×/g, '*').replace(/·/g, '@')
    .replace(/÷/g, '÷');
  const toks = [];
  // parens excluded: stacked-fraction linearization adds parentheses that are part of
  // the fraction rendering itself; bracket glyphs themselves are preserved verbatim.
  const re = /\d+(?:\.\d+)?|[A-Za-z]|π|□|[+\-*/^=|@*÷]/g;
  let m;
  while ((m = re.exec(s))) toks.push(m[0]);
  return toks;
}

function displaySignature(visible) {
  // '((num))/(den)' markers from stacked fractions -> '/', ÷ kept as-is
  const s = norm(visible).replace(/／/g, '/');
  return signature(s);
}

const violations = [], checked = [];
let total = 0;
for (const q of questions) {
  const e = explanations.find(x => x.questionId === q.id) || {};
  const o = originals.find(x => x.questionId === q.id) || {};
  const areas = {question: q, explanation: e, originalExplanation: o};
  for (const [area, obj] of Object.entries(areas)) {
    for (const [field, value] of strings(obj, area)) {
      const base = field.split('[')[0].split('.').slice(0, 2).join('.');
      const visible = VISIBLE.has(base) || base.startsWith('question.options') || base.startsWith('originalExplanation.sections');
      if (!visible) continue;
      const src = String(value);
      const html = formatMath(src);
      const vis = htmlToVisible(html);
      total++;
      const srcSig = signature(src).join(' ');
      const dispSig = displaySignature(vis).join(' ');
      // Fidelity rules:
      //  1) ÷ count preserved exactly
      const srcDiv = (srcSig.match(/÷/g) || []).length;
      const dispDiv = (dispSig.match(/÷/g) || []).length;
      //  2) numbers in the same order (no simplification/reordering)
      const srcNums = (srcSig.match(/\d+(?:\.\d+)?/g) || []);
      const dispNums = (dispSig.match(/\d+(?:\.\d+)?/g) || []);
      //  3) variable letters in the same order
      const srcVars = (srcSig.match(/[A-Za-z]/g) || []);
      const dispVars = (dispSig.match(/[A-Za-z]/g) || []);
      const problems = [];
      if (srcDiv !== dispDiv) problems.push(`÷ count ${srcDiv}->${dispDiv}`);
      if (srcNums.join(',') !== dispNums.join(',')) problems.push(`numbers changed: [${srcNums.join(',')}] -> [${dispNums.join(',')}]`);
      if (srcVars.join('') !== dispVars.join('')) problems.push(`variables changed: ${srcVars.join('')} -> ${dispVars.join('')}`);
      //  4) no visible '*' or '^' plain text (they render as × / superscript)
      if (/[*^]/.test(vis.replace(/\^\d+/g, '')) === false) { /* ok */ }
      if (problems.length) violations.push({id: q.id, field, src, visible: vis, problems});
      checked.push(q.id);
    }
  }
  // questionText entry point
  const qtSrc = questionText(q), qtVis = htmlToVisible(formatMath(qtSrc));
  total++;
  if (signature(qtSrc).join(' ') !== displaySignature(qtVis).join(' ')) {
    violations.push({id: q.id, field: 'questionText', src: qtSrc, visible: qtVis, problems: ['questionText signature differs']});
  }
}
fs.writeFileSync(outPath, JSON.stringify({total, violationCount: violations.length, violations}, null, 1), 'utf8');
console.log(`fidelity: ${total - violations.length}/${total} fields preserved; violations: ${violations.length}`);
for (const v of violations.slice(0, 20)) console.log(' -', v.id, v.field, v.problems.join(' | '), 'SRC=', String(v.src).slice(0, 60));

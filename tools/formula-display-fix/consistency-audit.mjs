// FORMULA-04: verify every student-facing context routes through the shared formatter.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [outputDir] = process.argv.slice(2);
if (!outputDir) { console.error('usage: node consistency-audit.mjs <output-dir>'); process.exit(2); }
const {formatMath, questionText} = await import(pathToFileURL(path.join(repo, 'docs/releases/v72/js/formatMath.js')).href);
const read = p => fs.readFileSync(path.join(repo, p), 'utf8');
const readJson = p => JSON.parse(read(p));
const questions = readJson('docs/releases/v72/data/questions.json');
const explanations = new Map(readJson('docs/releases/v72/data/explanations.json').entries.map(e => [e.questionId, e]));
const originals = new Map(readJson('docs/releases/v72/data/original-explanations.json').entries.map(e => [e.questionId, e]));
const sources = {
  'app.js': read('docs/releases/v72/js/app.js'),
  'questionPreview.js': read('docs/releases/v72/js/questionPreview.js'),
  'parentDashboard.js': read('docs/releases/v72/js/parentDashboard.js'),
  'repeatedErrors.js': read('docs/releases/v72/js/repeatedErrors.js'),
};
const checks = [
  {context: '答题页题干', file: 'app.js', pattern: 'formatMath(questionText(q))'},
  {context: '逐题结果题干', file: 'app.js', pattern: 'formatMath(questionText(q))'},
  {context: '订正页题干', file: 'app.js', pattern: 'formatMath(questionText(q))'},
  {context: '标准答案', file: 'app.js', pattern: 'formatMath(qAnswer(q))'},
  {context: 'AI提示', file: 'app.js', pattern: 'formatMath(explanationFor(q).hint)'},
  {context: 'AI解析步骤', file: 'app.js', pattern: 'formatMath(x)'},
  {context: '题库预览题干', file: 'questionPreview.js', pattern: 'formatMath(questionText(q))'},
  {context: '题库预览答案', file: 'questionPreview.js', pattern: 'formatMath(Array.isArray(q.answer)'},
  {context: '家长记录题干', file: 'parentDashboard.js', pattern: 'formatMath(questionText(byId.get(row.questionId)))'},
  {context: '错题回顾题干', file: 'repeatedErrors.js', pattern: 'formatMath(questionText(row.question))'},
  {context: '历史记录答案', file: 'repeatedErrors.js', pattern: 'formatMath(recordedAnswer('},
].map(c => ({...c, pass: sources[c.file].includes(c.pattern)}));
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
const originalPart = part => {
  if (part.kind === 'fraction') return `<span class="math-fraction"><span class="math-numerator">${formatMath(part.numerator)}</span><span class="math-denominator">${formatMath(part.denominator)}</span></span>`;
  if (part.kind === 'math') return formatMath(String(part.value || '').replace(/\^\(([+-]?\d+)\)/g, '^$1'));
  return esc(part.value);
};
const ids = ['Q0346', 'Q0398', 'Q0423', 'Q0566', 'Q0212', 'Q0413'];
const blocks = ids.map(id => {
  const q = questions.find(x => x.id === id);
  const e = explanations.get(id);
  const o = originals.get(id);
  const originalHtml = o ? (o.body ? o.body.split(/\n+/).map(line => `<p>${formatMath(line)}</p>`).join('') : (o.sections || []).map(s => `<section><h4>${esc(s.label)}</h4>${(s.lines || []).map(line => `<div>${line.map(originalPart).join('')}</div>`).join('')}</section>`).join('')) : '无原件解析';
  return `<article class="card"><h2>${id}</h2>
    <h3>答题页 / 题库预览 / 订正页题干</h3><div class="question">${formatMath(questionText(q))}</div>
    <h3>标准答案</h3><div>${formatMath(Array.isArray(q.answer) ? q.answer.join('；') : q.answer)}</div>
    <h3>提示</h3><div>${e ? formatMath(e.hint) : '无'}</div>
    <h3>AI 解析</h3><div>${e ? formatMath(e.steps.join('；')) + '　最终答案：' + formatMath(Array.isArray(e.finalAnswer) ? e.finalAnswer.join('；') : e.finalAnswer) : '无'}</div>
    <h3>原始解析</h3><div>${originalHtml}</div>
    <h3>历史/错题回顾答案</h3><div>${formatMath(Array.isArray(q.answer) ? q.answer.join('；') : q.answer)}</div>
  </article>`;
}).join('');
fs.mkdirSync(outputDir, {recursive: true});
const css = read('docs/releases/v72/css/style.css');
fs.writeFileSync(path.join(outputDir, 'consistency-contexts.html'), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>显示一致性上下文</title><style>${css}body{background:#f6f4ef}.wrap{max-width:1200px;margin:auto;padding:24px}h2{font-size:20px}h3{font-size:13px;color:#5c6764}.question{font-size:22px}</style></head><body><main class="wrap"><h1>显示一致性：六道关键题的八类上下文</h1>${blocks}</main></body></html>`);
const report = {generatedAt: new Date().toISOString(), checks, pass: checks.every(c => c.pass)};
fs.writeFileSync(path.join(outputDir, 'consistency-audit.json'), JSON.stringify(report, null, 2));
console.log(`FORMULA-04: ${checks.filter(c => c.pass).length}/${checks.length} call-site checks passed`);
if (!report.pass) process.exitCode = 1;

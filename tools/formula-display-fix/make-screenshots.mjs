// FORMULA-01: generate before/after comparison pages for the 37 ledger questions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [beforeModuleArg, beforeScanArg, outputDir] = process.argv.slice(2);
if (!beforeModuleArg || !beforeScanArg || !outputDir) {
  console.error('usage: node make-screenshots.mjs <before-formatMath.js> <before-scan.json> <output-dir>');
  process.exit(2);
}
const before = await import(pathToFileURL(path.resolve(beforeModuleArg)).href);
const after = await import(pathToFileURL(path.join(repo, 'docs/releases/v71/js/formatMath.js')).href);
const questions = JSON.parse(fs.readFileSync(path.join(repo, 'docs/releases/v71/data/questions.json'), 'utf8'));
const beforeScan = JSON.parse(fs.readFileSync(path.resolve(beforeScanArg), 'utf8'));
const css = fs.readFileSync(path.join(repo, 'docs/releases/v71/css/style.css'), 'utf8');
const ids = ['Q0015','Q0016','Q0021','Q0022','Q0028','Q0080','Q0200','Q0202','Q0205','Q0206','Q0209','Q0212','Q0215','Q0220','Q0221','Q0290','Q0310','Q0334','Q0338','Q0342','Q0346','Q0366','Q0389','Q0397','Q0398','Q0406','Q0413','Q0415','Q0423','Q0566','Q0567','Q0568','Q0569','Q0570','Q0571','Q0572'];
const byId = new Map(questions.map(q => [q.id, q]));
const answerText = q => Array.isArray(q.answer) ? q.answer.join('；') : q.answer;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

fs.mkdirSync(outputDir, {recursive: true});
for (let page = 1; page <= 4; page++) {
  const slice = ids.slice((page - 1) * 10, page * 10);
  const rows = slice.map(id => {
    const q = byId.get(id);
    const beforeStem = before.questionText(q);
    const afterStem = after.questionText(q);
    const sourceIssue = beforeScan.records[id] ? Object.entries(beforeScan.records[id])[0] : null;
    const issueSource = sourceIssue ? sourceIssue[1][0].source : '（结构化原件路径，原扫描误报）';
    return `<article class="card row">
      <h2>${id} · ${esc(q.knowledgePoint || '')}</h2>
      <p class="raw">题库原始字段：${esc(beforeStem)}</p>
      <p class="raw">问题字段示例：${esc(issueSource)}</p>
      <div class="cols">
        <div><h3>整改前 · 题干</h3><div class="question">${before.formatMath(beforeStem)}</div><h3>整改前 · 标准答案</h3><div class="answer">${before.formatMath(answerText(q))}</div></div>
        <div><h3>整改后 · 题干</h3><div class="question">${after.formatMath(afterStem)}</div><h3>整改后 · 标准答案</h3><div class="answer">${after.formatMath(answerText(q))}</div></div>
      </div>
    </article>`;
  }).join('');
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>公式整改前后对比 ${page}</title><style>${css}
  body{background:#f6f4ef}.wrap{max-width:1280px;margin:0 auto;padding:24px}.row{break-inside:avoid;margin-bottom:18px}.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}.cols>div{min-width:0;background:#fff;border:1px solid #e4e0d6;border-radius:12px;padding:12px}.raw{font-size:12px;color:#5c6764;overflow-wrap:anywhere}.question,.answer{font:600 20px/1.8 var(--serif);overflow-wrap:anywhere}.answer{font-size:18px}h1{font-size:24px}h2{font-size:17px;margin-bottom:6px}h3{font-size:12px;color:#5c6764;margin:6px 0}</style></head><body><main class="wrap"><h1>数学公式整改前后对比 · 第 ${page} / 4 页</h1><p>本地整改分支，未发布；仅用于 FORMULA-01 逐题验收。</p>${rows}</main></body></html>`;
  fs.writeFileSync(path.join(outputDir, `formula-compare-${page}.html`), html);
}
const keyIds = ['Q0346', 'Q0338', 'Q0398', 'Q0423', 'Q0566', 'Q0406'];
const keyRows = keyIds.map(id => {
  const q = byId.get(id);
  return `<article class="card row"><h2>${id} · 重点复核</h2><p class="raw">${esc(after.questionText(q))}</p><div class="cols"><div><h3>整改前</h3><div class="question">${before.formatMath(before.questionText(q))}</div></div><div><h3>整改后</h3><div class="question">${after.formatMath(after.questionText(q))}</div></div></div></article>`;
}).join('');
const keyStyle = `body{background:#f6f4ef}.wrap{max-width:1500px;margin:0 auto;padding:28px}.row{margin-bottom:24px}.cols{display:grid;grid-template-columns:1fr 1fr;gap:20px}.cols>div{min-width:0;background:#fff;border:1px solid #e4e0d6;border-radius:12px;padding:16px}.question{font-size:30px;line-height:1.9;overflow-wrap:anywhere}.raw{font-size:15px;color:#5c6764;overflow-wrap:anywhere}h1{font-size:30px}h2{font-size:20px}h3{font-size:14px;color:#5c6764}:root[data-theme=dark] body{background:#121816;color:#edf2f0}:root[data-theme=dark] .cols>div{background:#1b2321;border-color:#3b4943}:root[data-theme=dark] .raw,:root[data-theme=dark] h3{color:#a8b4af}`;
const keyHtml = theme => `<!doctype html><html lang="zh-CN"${theme === 'dark' ? ' data-theme="dark"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>重点公式对比</title><style>${css}\n${keyStyle}</style></head><body><main class="wrap"><h1>重点公式整改前后对比（Q0346 / Q0398 / Q0423 等）</h1>${keyRows}</main></body></html>`;
fs.writeFileSync(path.join(outputDir, 'formula-key-cases.html'), keyHtml('light'));
fs.writeFileSync(path.join(outputDir, 'formula-key-cases-dark.html'), keyHtml('dark'));
fs.writeFileSync(path.join(outputDir, 'formula-key-cases-large.html'), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>重点公式对比-放大字号</title><style>${css}\n${keyStyle.replace('font-size:30px', 'font-size:42px')}</style></head><body><main class="wrap"><h1>重点公式对比 · 字号放大模拟（非 iPad Safari 真机）</h1>${keyRows}</main></body></html>`);
console.log(`wrote 4 comparison pages + key cases -> ${outputDir}`);

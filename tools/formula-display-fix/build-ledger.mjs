// Build the 37-question remediation ledger with A/B/C evidence classification.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [outputPath] = process.argv.slice(2);
if (!outputPath) { console.error('usage: node build-ledger.mjs <output.md>'); process.exit(2); }
const questions = JSON.parse(fs.readFileSync(path.join(repo, 'docs/releases/v71/data/questions.json'), 'utf8'));
const byId = new Map(questions.map(q => [q.id, q]));
const ids = ['Q0015','Q0016','Q0021','Q0022','Q0028','Q0080','Q0200','Q0202','Q0205','Q0206','Q0209','Q0212','Q0215','Q0220','Q0221','Q0290','Q0310','Q0334','Q0338','Q0342','Q0346','Q0366','Q0389','Q0397','Q0398','Q0403','Q0406','Q0413','Q0415','Q0423','Q0566','Q0567','Q0568','Q0569','Q0570','Q0571','Q0572'];
const p0 = new Set(['Q0080','Q0200','Q0202','Q0205','Q0206','Q0209','Q0215','Q0221','Q0310','Q0338','Q0342','Q0346','Q0397','Q0398','Q0406','Q0415','Q0423','Q0566','Q0567','Q0568','Q0569','Q0570','Q0571','Q0572']);
const aClass = new Set(['Q0366','Q0389','Q0397','Q0398','Q0403','Q0413']);
const noChange = new Set(['Q0389','Q0403','Q0413']);
const override = new Set(['Q0415','Q0423']);
const evidence = {
  Q0015: 'PDF 原件文件存在；标准答案与符号化简规则一致；本次未完成 PDF 页面视觉核对',
  Q0016: 'PDF 原件文件存在；带分数与答案相互印证；本次未完成 PDF 页面视觉核对',
  Q0021: 'PDF 原件文件存在；标准答案与符号化简规则一致',
  Q0022: 'PDF 原件文件存在；带分数与答案相互印证',
  Q0028: 'PDF 原件文件存在；多重符号化简答案一致',
  Q0080: '标准答案 a-3b+6 支持 (3/5)(5b-10) 的解释',
  Q0200: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified',
  Q0202: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified，k=1/5',
  Q0205: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified',
  Q0206: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified',
  Q0209: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified，结果 98',
  Q0212: '标准答案与幂运算法则一致；解析文本为历史审核记录',
  Q0215: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified',
  Q0220: '标准答案与指数关系 2x-5y=4 相互印证',
  Q0221: 'teacherAnswer / calculatedAnswer / auditStatus 均为 verified',
  Q0290: '标准答案与幂运算法则一致；历史审核记录支持',
  Q0310: 'answerCheck / auditStatus verified；答案 -a^5b^2 支持除以 ab',
  Q0334: '标准答案与幂运算法则一致；历史审核记录支持',
  Q0338: 'answerCheck / auditStatus verified；答案 -5/13 支持带分数解释',
  Q0342: 'teacherAnswer / calculatedAnswer / answerCheck verified，结果 (15a+16b-6)/6',
  Q0346: '用户指定按教师答案 4x-4y、数值 2 及独立计算；原件未视觉核实',
  Q0366: '原件截图 Q0366-v071-1.png 已视觉核实分数、负号与指数范围',
  Q0389: '原件截图 Q0389-1.png 已核实；详解确认答案为 -2a^3b^3，答案行斜杠为文本分隔',
  Q0397: '原件截图 Q0397-1.png 已核实六个代数式及分母 π',
  Q0398: '原件截图 Q0398-1.png 已核实六个代数式；选项 B 已确认',
  Q0403: '原件截图 Q0403-1.png 已核实 D 项 x^6÷x^2=x^4；结构化部件已正确',
  Q0406: '标准答案 x=1 与分式为零的条件一致；无外部原件',
  Q0413: '原件截图 Q0413-1.png 已核实完全平方公式与指数范围',
  Q0415: '答案 C=a/b 与独立计算一致；无原件，按 B 类展示层加括号',
  Q0423: '答案 B=3/2 与独立计算一致；重点复核运算符未丢失，按 B 类展示层加括号',
};
const decision = id => {
  if (noChange.has(id)) return '原件/结构化部件已正确；审核扫描误报关闭，不改数据或代码语义';
  if (override.has(id)) return '仅展示层 override 增加分母括号；题库字段与判题数据不变';
  if (id === 'Q0346') return '渲染器按 (−1/2)×x 显示复合分式；保留原件未视觉核实说明';
  if (id === 'Q0389') return '保留原件答案行文本斜杠，不按分式渲染；结构化分数路径不变';
  return '渲染器结构化修复：上下分式/乘方/乘除/括号/带分数；不改题库与判题字段';
};
const rows = ids.map(id => {
  const q = byId.get(id);
  const raw = q.displayQuestion || q.question || q.mathVerification?.expression || '';
  const klass = aClass.has(id) ? 'A' : 'B';
  return {id, severity: p0.has(id) ? 'P0' : 'P1', evidenceClass: klass, evidence: evidence[id] || '标准答案与独立计算交叉印证；无原件视觉核实', raw, decision: decision(id)};
});
const md = `# 37 道问题题目逐题整改台账

- 基线：v0.8.5 / v71 / ${'528777daa2e8d4ca4b78e195ade69b8e8bdf86c9'}
- 证据分类：A=原始试卷/原件截图已核实；B=历史审核记录+标准答案+独立计算互证；C=含义仍歧义，禁止修改。
- 本批次 A 类 ${rows.filter(r => r.evidenceClass === 'A').length} 题、B 类 ${rows.filter(r => r.evidenceClass === 'B').length} 题、C 类 0 题。C 类为 0，故无“暂停整改等待人工确认”的题目。
- 所有处置均不修改题目 ID、原始判题表达式、标准答案、正确选项、判题逻辑、出题策略、数据库或历史记录。

| ID | 级别 | 证据类 | 原始字段（节选） | 证据说明 | 处置决定 |
|---|---|---|---|---|---|
${rows.map(r => `| ${r.id} | ${r.severity} | ${r.evidenceClass} | \`${String(r.raw).replace(/\|/g, '\\|').slice(0, 120)}\` | ${r.evidence} | ${r.decision} |`).join('\n')}

## 特别说明

- Q0346：仅做展示层结构化修复，分母明确显示为 \`(−1/2)×x\`，化简结果仍为 \`4x−4y\`，代入仍为 \`2\`；原件视觉核实仍缺失。
- Q0398：A 类原件截图确认 \`(3m−7n)/6\`、\`1/x\`、\`(y−5)/π\` 等分母范围；整改后均由上下分式呈现，运算符未丢失。
- Q0423：B 类证据支持 \`(a/b) ÷ (2a/(3b))\`；整改后显示 \`a/b ÷ (2a/(3b))\`，\`÷\` 与两层分式均保留。
- Q0389、Q0403、Q0413：原审核扫描把结构化原件部件拼接后重复格式化，产生误报；实际 UI 中文本部件不进入 \`formatMath\`，因此不做语义改动。
`;
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, md);
console.log(`wrote ${outputPath} rows=${rows.length} A=${rows.filter(r => r.evidenceClass === 'A').length} B=${rows.filter(r => r.evidenceClass === 'B').length} C=0`);

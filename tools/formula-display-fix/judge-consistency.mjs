// FORMULA-05: run identical inputs through baseline and remediation scoring modules.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [beforeScoringArg, outputPath] = process.argv.slice(2);
if (!beforeScoringArg || !outputPath) {
  console.error('usage: node judge-consistency.mjs <before-scoring.js> <output.json>');
  process.exit(2);
}
const before = await import(pathToFileURL(path.resolve(beforeScoringArg)).href);
const after = await import(pathToFileURL(path.join(repo, 'docs/releases/v71/js/scoring.js')).href);
const questions = JSON.parse(fs.readFileSync(path.join(repo, 'docs/releases/v71/data/questions.json'), 'utf8'));
const ids = ['Q0015','Q0016','Q0021','Q0022','Q0028','Q0080','Q0200','Q0202','Q0205','Q0206','Q0209','Q0212','Q0215','Q0220','Q0221','Q0290','Q0310','Q0334','Q0338','Q0342','Q0346','Q0366','Q0389','Q0397','Q0398','Q0406','Q0413','Q0415','Q0423','Q0566','Q0567','Q0568','Q0569','Q0570','Q0571','Q0572'];
const byId = new Map(questions.map(q => [q.id, q]));

function inputsFor(q, correct) {
  if (q.questionType === 'single_choice') {
    if (!correct) return [(q.options || []).find(o => !(q.correctOptionIds || []).includes(o.id))?.id || 'X'];
    return [q.correctOptionIds?.[0] || 'X'];
  }
  if (correct) return Array.isArray(q.answer) ? q.answer : [q.answer];
  return Array.isArray(q.answer) ? q.answer.map(() => '0') : ['0'];
}

const cases = [];
for (const id of ids) {
  const q = byId.get(id);
  for (const mode of ['correct', 'incorrect']) {
    const inputs = inputsFor(q, mode === 'correct');
    const beforeResult = before.score(q, inputs);
    const afterResult = after.score(q, inputs);
    cases.push({id, mode, inputs, before: beforeResult, after: afterResult, identical: JSON.stringify(beforeResult) === JSON.stringify(afterResult)});
  }
}
const mismatches = cases.filter(c => !c.identical);
const report = {
  generatedAt: new Date().toISOString(),
  caseCount: cases.length,
  mismatches,
  pass: mismatches.length === 0,
  note: 'Scoring/data modules are byte-identical to baseline (see data-integrity report); display overrides never enter score inputs.',
};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(`FORMULA-05: ${cases.length - mismatches.length}/${cases.length} identical -> ${outputPath}`);
if (mismatches.length) process.exitCode = 1;

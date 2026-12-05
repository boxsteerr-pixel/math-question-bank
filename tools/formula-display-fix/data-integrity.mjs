// FORMULA-06: verify only display-rendering files changed; data, scoring, DB and published entry unchanged.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [baselinePath, outputPath] = process.argv.slice(2);
if (!baselinePath || !outputPath) {
  console.error('usage: node data-integrity.mjs <baseline-manifest.json> <output.json>');
  process.exit(2);
}
const baseline = JSON.parse(fs.readFileSync(path.resolve(baselinePath), 'utf8'));
const allowedPrefixes = [
  'js/formatMath.js',
  'js/formulaDisplayOverrides.js',
  'docs/releases/v71/js/formatMath.js',
  'docs/releases/v71/js/formulaDisplayOverrides.js',
  'tools/formula-display-fix/',
];
const protectedPatterns = [
  /^data\/questions/,
  /^docs\/releases\/v71\/data\//,
  /js\/(scoring|scoringPolicy|rationalExpression|factorizedForm|attemptPolicy|choice|db|questionEngine)\.js$/,
  /docs\/releases\/v71\/js\/(scoring|scoringPolicy|rationalExpression|factorizedForm|attemptPolicy|choice|db|questionEngine)\.js$/,
  /^docs\/(index|parent|question-preview)\.html$/,
  /service-worker\.js$/,
];
const listTracked = () => requireGit(['ls-files']);
function requireGit(args) {
  const {execFileSync} = requireChildProcess();
  return execFileSync('git', ['-C', repo, ...args], {encoding: 'utf8'}).trim().split('\n').filter(Boolean);
}
function requireChildProcess() {
  return {execFileSync: (...args) => childProcess.execFileSync(...args)};
}
import childProcess from 'node:child_process';
const currentFiles = [...new Set([...listTracked(), ...requireGit(['ls-files', '--others', '--exclude-standard'])])];
const after = {};
for (const file of currentFiles) {
  const full = path.join(repo, file);
  if (fs.existsSync(full) && fs.statSync(full).isFile()) after[file] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
}
const changed = [];
for (const file of new Set([...Object.keys(baseline.allTrackedFiles), ...Object.keys(after)])) {
  const beforeHash = baseline.allTrackedFiles[file] ?? null;
  const afterHash = after[file] ?? null;
  if (beforeHash !== afterHash) changed.push({file, before: beforeHash, after: afterHash, allowed: allowedPrefixes.some(prefix => file === prefix || file.startsWith(prefix))});
}
const prohibited = changed.filter(c => !c.allowed);
const protectedChanged = changed.filter(c => protectedPatterns.some(pattern => pattern.test(c.file)));
const criticalBeforeAfter = {};
for (const file of Object.keys(baseline.criticalFiles)) {
  criticalBeforeAfter[file] = {before: baseline.criticalFiles[file].sha256, after: after[file] ?? null, unchanged: baseline.criticalFiles[file].sha256 === (after[file] ?? null)};
}
const report = {
  generatedAt: new Date().toISOString(),
  baselineCommit: baseline.baselineCommit,
  changedFileCount: changed.length,
  changedFiles: changed,
  unauthorizedChanges: prohibited,
  protectedFileChanges: protectedChanged,
  criticalFiles: criticalBeforeAfter,
  pass: prohibited.length === 0 && protectedChanged.length === 0,
};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({changedFileCount: changed.length, unauthorized: prohibited.length, protectedChanged: protectedChanged.length, pass: report.pass, changed: changed.map(c => c.file)}, null, 2));
if (!report.pass) process.exitCode = 1;

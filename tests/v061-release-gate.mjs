import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {score} from '../js/scoring.js';import {score as oldScore} from './fixtures/v060-js/scoring.js';
import '../js/version.js';
const bytes=fs.readFileSync(new URL('../data/questions.json',import.meta.url)),oldBytes=fs.readFileSync(new URL('./fixtures/formal-368-v054.json',import.meta.url));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(sha(oldBytes),'13cdefaeca70001581c0e33cc93ec0f2a5c4194d30cf11b99dac5d4211ec90d5');
assert.equal(sha(bytes),'4c334ecfd0d1c264080b24174c69a2086a4dd944b91a3fe9751b373de7076dc0');
const bank=JSON.parse(bytes),old=JSON.parse(oldBytes),byId=new Map(bank.map(q=>[q.id,q]));
assert.equal(old.length,368);assert.equal(bank.length,435);assert.equal(byId.size,435);
for(const q of old)assert.deepEqual(byId.get(q.id),q,`historic question changed: ${q.id}`);
assert.equal(globalThis.MATH_PWA_VERSION.dbVersion,4);assert.equal(globalThis.MATH_PWA_VERSION.questionBankVersion,'2026.11.435');
let compatibility=0;for(const version of [1,2,3])for(const q of (version<3?old:bank)){
  const standard=q.questionType==='single_choice'?q.correctOptionIds:Array.isArray(q.answer)?q.answer:[q.answer];
  for(const inputs of [standard,standard.map(()=>'999999')]){
    assert.deepEqual(score(q,inputs,{scoringPolicyVersion:version}),oldScore(q,inputs,{scoringPolicyVersion:version}),`${q.id} v${version}`);compatibility++;
  }
}
for(const q of bank){const values=q.questionType==='single_choice'?q.correctOptionIds:Array.isArray(q.answer)?q.answer:[q.answer];assert.equal(score(q,values,{scoringPolicyVersion:4}).correct,true,q.id)}
console.log(`Release bank PASS: ${old.length} historic objects unchanged; ${bank.length} unique; ${compatibility} v1/v2/v3 comparisons; 435 v4 standards.`);

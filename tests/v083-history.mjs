const srcCacheId=(await import('node:fs')).default.readdirSync(new URL('../docs/releases/',import.meta.url)).map(d=>d.match(/^v\d+$/)?.[0]).filter(Boolean).sort().at(-1);
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
globalThis.document={documentElement:{dataset:{}},addEventListener(){}};globalThis.localStorage={getItem(){return null}};
const chart=await import('../docs/releases/'+srcCacheId+'/js/dashboardCharts.js');
const base={initialSubmitted:true,initialOutcome:'wrong',firstAttemptCorrect:false,gaveUp:false,resolved:true,corrected:true,firstAnswer:['a'],finalAnswer:['b'],manualCheck:false};
const rows=[{...base,attemptCount:2},{...base,attemptCount:3},{...base,attemptCount:17},{...base,attemptCount:2,gaveUp:true},{...base,attemptCount:2,manualDecision:{correct:true}},{...base,attemptCount:1,resolved:false,corrected:false},{...base,attemptCount:2,learningLoop:{version:1,validCorrections:1,correctionAttempts:[{number:1,correct:true}]}},{...base,attemptCount:0},{...base,attemptCount:2,firstAnswer:[]}];
assert.deepEqual(chart.historicalCorrectionSubmissions(rows),{once:1,twice:1,threePlus:1,unknown:4,unresolved:1,total:8});
const file=process.argv[2];
if(file){
 const bytes=fs.readFileSync(file),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),before=sha(bytes),data=JSON.parse(bytes.toString('utf8').replace(/^\\uFEFF/,'')),answers=data.stores.answers;
 const h=chart.historicalCorrectionSubmissions(answers),final=chart.finalCorrectionCounts(answers),stages=chart.observedStages(answers);
 assert.deepEqual(h,{once:75,twice:7,threePlus:1,unknown:4,unresolved:3,total:90});
 assert.equal(answers.length,742);assert.equal(final.reduce((n,[,v])=>n+v,0),92);assert.equal(final.slice(0,4).reduce((n,[,v])=>n+v,0),89);
 assert.equal(sha(fs.readFileSync(file)),before);
 console.log(JSON.stringify({backupVersion:data.appVersion,createdAt:data.createdAt,answers:answers.length,history:h,final,stages:stages.map(x=>({participants:x.participants,judged:x.judged})),backupUnchanged:true},null,2));
}else console.log('PASS synthetic historical submissions');
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
globalThis.document={documentElement:{dataset:{}},addEventListener(){}};globalThis.localStorage={getItem(){return null}};
const {repeatedErrorData}=await import('../docs/releases/v69/js/repeatedErrors.js');
const sampleQuestion={id:'QTEST',question:'x',knowledgePoint:'相反数'};
const base={questionId:'QTEST',initialSubmitted:true,initialOutcome:'wrong',firstAttemptCorrect:false};
const sample=[
 {...base,key:'2026-11-01:QTEST',date:'2026-11-01',submittedOn:'2026-11-01',submittedAt:1000,corrected:true,resolved:true,endTime:2000},
 {...base,key:'2026-11-02:QTEST',date:'2026-11-02',submittedOn:'2026-11-02',submittedAt:3000,resolved:false,learningLoop:{version:1,validCorrections:2}},
 {...base,key:'2026-11-03:QTEST',date:'2026-11-03',submittedOn:'2026-11-03',resolved:false}
];
const taskData=[{date:'2026-11-02',items:[{questionId:'QTEST',sourceType:'wrong_review'}]}];
const sampleResult=repeatedErrorData({answers:[...sample,sample[1]],tasks:taskData,bank:[sampleQuestion],today:'2026-11-03'});
assert.equal(sampleResult.length,1);assert.equal(sampleResult[0].errors,3);assert.equal(sampleResult[0].again,1);assert.equal(sampleResult[0].uncertain,1);assert.equal(sampleResult[0].reviewAfter,1);assert.equal(sampleResult[0].multipleEffective,true);
const recent=repeatedErrorData({answers:sample,tasks:taskData,bank:[sampleQuestion],today:'2026-11-03',days:1});
assert.equal(recent[0].errors,1);assert.equal(recent[0].uncertain,1);
const file=process.argv[2],raw=fs.readFileSync(file),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),d=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')),bank=JSON.parse(fs.readFileSync('docs/releases/v69/data/questions.json','utf8'));
const rows=repeatedErrorData({answers:d.stores.answers,tasks:d.stores.dailyTasks,bank,wrongQuestions:d.stores.wrongQuestions,today:'2026-12-02'});
const wrong=d.stores.answers.filter(x=>x.firstAttemptCorrect===false||x.initialOutcome==='wrong');
const out={answers:d.stores.answers.length,wrongAttempts:wrong.length,wrongQuestions:rows.length,repeatedDates:rows.filter(x=>x.repeatedDates).length,confirmedAgainQuestions:rows.filter(x=>x.again).length,confirmedAgainCount:rows.reduce((n,x)=>n+x.again,0),unknownAgainQuestions:rows.filter(x=>x.uncertain).length,confirmedReviewAfterQuestions:rows.filter(x=>x.reviewAfter).length,confirmedReviewAfterCount:rows.reduce((n,x)=>n+x.reviewAfter,0),reviewQuestions:rows.filter(x=>x.review).length,reviewCount:rows.reduce((n,x)=>n+x.review,0),q0189:rows.find(x=>x.id==='Q0189')?.errors,q0342:rows.find(x=>x.id==='Q0342')?.errors};
console.log(JSON.stringify(out));assert.equal(out.answers,742);assert.equal(out.wrongAttempts,92);assert.equal(out.wrongQuestions,59);assert.equal(out.repeatedDates,24);assert.equal(out.reviewQuestions,21);assert.equal(out.reviewCount,30);assert.equal(out.q0189,4);assert.equal(out.q0342,3);assert.equal(hash(fs.readFileSync(file)),hash(raw));console.log(JSON.stringify(out,null,2));
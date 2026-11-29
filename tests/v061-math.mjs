import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {score} from '../js/scoring.js';
import {freezeTaskScoringPolicy,questionForFrozenPolicy} from '../js/scoringPolicy.js';
const q=JSON.parse(fs.readFileSync(new URL('../data/questions.json',import.meta.url)));
const byId=id=>q.find(x=>x.id===id), v4={scoringPolicyVersion:4};
for(const id of ['Q0066','Q0061']){const input=id==='Q0066'?'x^a':'(-a+2b+c)+x^a-1';assert.notEqual(score(byId(id),[input],v4).correct,true)}
for(const input of ['x^a','x^-1','x^0.5','x^1000000000','(x+y+z)^50','(x+y+z+a+b+c+d+e)^12','('.repeat(49)+'x'+')'.repeat(49),'x+'.repeat(600)+'x']){
  const program=`import {score} from './js/scoring.js'; console.log(JSON.stringify(score({answerType:'expression',answer:'1'},[${JSON.stringify(input)}],{scoringPolicyVersion:1})))`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',program],{encoding:'utf8',timeout:3000});assert.equal(result.status,0,`${input}: ${result.error||result.stderr}`);assert.notEqual(JSON.parse(result.stdout).correct,true);
}
assert.equal(score({answerType:'expression',answer:'x^2'},['x^(2)'],v4).correct,true);
assert.equal(score({answerType:'expression',answer:'x^32'},['x^(32)'],v4).correct,true);
for(const [id,input] of [['Q0272','(4a-8)(a+2)'],['Q0269','(3m+9n)(m+2n)'],['Q0242','(-21a+3b)(a-3b)']]){assert.equal(score(byId(id),[input],v4).correct,false);assert.equal(score(byId(id),[input],{scoringPolicyVersion:3}).correct,true)}
const fact={answerType:'expression',answer:'2(x+1)(x-1)',answerConstraint:'fully_factored',fullyFactored:true};
for(const input of ['(x-1)2(x+1)','(x+1)(x-1)*2','-2(-x-1)(x-1)'])assert.equal(score(fact,[input],v4).correct,true,input);
for(const input of ['(2x+2)(x-1)','(-2x-2)(1-x)'])assert.equal(score(fact,[input],v4).correct,false,input);
const fractional={...fact,answer:'(1/2)(x+1)(x-1)'};for(const input of ['(x/2+1/2)(x-1)','(1/2)(x-1)(x+1)'])assert.equal(score(fractional,[input],v4).correct,true,input);
const variable={...fact,answer:'x(x+1)(x-1)'};assert.equal(score(variable,['(x^2+x)(x-1)'],v4).correct,false);
const factors=q.filter(x=>x.answerConstraint==='fully_factored');assert.equal(factors.length,86);for(const question of factors)assert.equal(score(question,[question.answer],v4).correct,true,question.id);
const rational={answerType:'rational_expression',answer:'3/2',originalExpression:'3/2',answerConstraint:'simplest_fraction'};
assert.equal(score(rational,['1+1/2'],v4).correct,false);assert.equal(score(rational,['(1+1/2)'],v4).correct,false);assert.equal(score(rational,['1+1/2'],{scoringPolicyVersion:3}).correct,true);
assert.equal(score({...rational,answerConstraint:null},['1+1/2'],v4).correct,true);
const multi=score(byId('Q0095'),['1/x','999999'],v4);assert.equal(multi.correct,false);assert.equal(multi.blankResults[0].manualCheck,true);assert.equal(multi.blankResults[1].correct,false);
for(const id of ['Q0095','Q0410']){const question=byId(id),values=[...question.answer],empty=score(question,['',values[1]],v4),invalid=score(question,['@',values[1]],v4),wrongInvalid=score(question,['@','999999'],v4);assert.equal(empty.unanswered,true,id);assert.equal(empty.blankResults[0].unanswered,true,id);assert.equal(invalid.invalidInput,true,id);assert.equal(invalid.blankResults[0].invalidInput,true,id);assert.equal(wrongInvalid.correct,false,id);assert.equal(wrongInvalid.blankResults[0].invalidInput,true,id);assert.equal(wrongInvalid.blankResults[1].correct,false,id)}
const task=freezeTaskScoringPolicy({questionIds:['Q0272']},q);assert.equal(task.scoringPolicyVersion,4);assert.equal(questionForFrozenPolicy(byId('Q0272'),task).version,4);
console.log('v0.6.1 bounded exponents, 86 factor references, v3/v4 and multi-blank PASS');

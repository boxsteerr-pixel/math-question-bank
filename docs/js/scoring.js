import {normalizeMathInput} from './formatMath.js';
import {isSingleChoice,scoreChoice} from './choice.js';
import {scoreRational,scoreConditions} from './rationalExpression.js';
import {checkFullyFactoredForm} from './factorizedForm.js';
import {CURRENT_SCORING_POLICY_VERSION,LEGACY_SCORING_POLICY_VERSION,supportedScoringPolicy,questionForFrozenPolicy} from './scoringPolicy.js';
const clean=s=>normalizeMathInput(s).replace(/[\s，。；;]/g,'').replace(/[\[\{]/g,'(').replace(/[\]\}]/g,')');
function fraction(input){const glyphs={'½':'1/2','⅓':'1/3','⅔':'2/3','¼':'1/4','¾':'3/4','⅕':'1/5','⅖':'2/5','⅗':'3/5','⅘':'4/5','⅙':'1/6','⅚':'5/6','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};const raw=normalizeMathInput(input).trim().replace(/[\u00a0\u2000-\u200b]/g,' ').replace(/⁄/g,'/').replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g,g=>` ${glyphs[g]}`).replace(/\s*\/\s*/g,'/').replace(/\s+/g,' ').trim(),mixed=raw.match(/^([+-]?)\s*(\d+)\s+(\d+)\/(\d+)$/);if(mixed){const v=Number(mixed[2])+Number(mixed[3])/Number(mixed[4]);return mixed[1]==='-'?-v:v}const s=raw.replace(/^([+-])\s+/,'$1');if(!/^[-+]?(\d+(?:\.\d+)?|\d+\/\d+)$/.test(s))throw Error('not number');if(s.includes('/')){let[a,b]=s.split('/').map(Number);return a/b}return Number(s)}
function toks(s){const r=[];for(let i=0;i<s.length;){if(/\d|\./.test(s[i])){let j=i+1;while(/[\d.]/.test(s[j]))j++;r.push(['n',s.slice(i,j)]);i=j}else if(/[a-zA-Z]/.test(s[i])){r.push(['v',s[i].toLowerCase()]);i++}else if('+-*/^()'.includes(s[i]))r.push([s[i++]]);else throw Error('token')}return r}
const add=(a,b)=>{const o=new Map(a);for(const[k,v]of b)o.set(k,(o.get(k)||0)+v);return o},neg=a=>new Map([...a].map(([k,v])=>[k,-v])),mul=(a,b)=>{const o=new Map;for(const[ka,va]of a)for(const[kb,vb]of b){const e={};for(const k of (ka?ka.split('*'):[])){const[p,n='1']=k.split('^');e[p]=(e[p]||0)+Number(n)}for(const k of(kb?kb.split('*'):[])){const[p,n='1']=k.split('^');e[p]=(e[p]||0)+Number(n)}const key=Object.keys(e).sort().map(k=>e[k]===1?k:`${k}^${e[k]}`).join('*');o.set(key,(o.get(key)||0)+va*vb)}return o};
function poly(s){
  if(typeof s!=='string'||s.length>2048)throw Error('expression_length_limit');
  const t=toks(clean(s));if(t.length>1024)throw Error('expression_token_limit');
  let p=0,depth=0,operations=0;const starts=()=>['n','v','('].includes(t[p]?.[0]);
  const boundedMul=(a,b)=>{operations+=a.size*b.size;if(operations>100000)throw Error('expression_operation_limit');const out=mul(a,b);if(out.size>1024||[...out.values()].some(v=>!Number.isFinite(v)))throw Error('expression_size_limit');return out};
  function e(){if(++depth>48)throw Error('expression_depth_limit');let a=m();while(['+','-'].includes(t[p]?.[0])){const op=t[p++][0],b=m();a=op==='+'?add(a,b):add(a,neg(b));if(a.size>1024)throw Error('expression_size_limit')}depth--;return a}
  function m(){let a=f();while(['*','/'].includes(t[p]?.[0])||starts()){const op=['*','/'].includes(t[p]?.[0])?t[p++][0]:'*',b=f();if(op==='/'){if(b.size!==1||!b.has('')||!Number.isFinite(b.get(''))||b.get('')===0)throw Error('symbol divide');a=new Map([...a].map(([k,v])=>[k,v/b.get('')]))}else a=boundedMul(a,b)}return a}
  function f(){let sign=1;if(['+','-'].includes(t[p]?.[0]))sign=t[p++][0]==='-'?-1:1;let a;if(t[p]?.[0]==='n'){const n=Number(t[p++][1]);if(!Number.isFinite(n))throw Error('number_syntax');a=new Map([['',n]])}else if(t[p]?.[0]==='v')a=new Map([[t[p++][1],1]]);else if(t[p]?.[0]==='('){p++;a=e();if(t[p]?.[0]!==')')throw Error('bracket');p++}else throw Error('factor');if(t[p]?.[0]==='^'){p++;const paren=t[p]?.[0]==='(';if(paren)p++;const exponent=t[p++];if(exponent?.[0]!=='n'||!/^\d+$/.test(exponent[1]))throw Error('exponent_syntax');if(paren&&t[p++]?.[0]!==')')throw Error('exponent_syntax');const n=Number(exponent[1]);if(!Number.isSafeInteger(n)||n>32)throw Error('exponent_limit');let x=new Map([['',1]]);for(let i=0;i<n;i++)x=boundedMul(x,a);a=x}return sign<0?neg(a):a}
  const out=e();if(p!==t.length)throw Error('tail');return out
}
function same(a,b){const x=poly(a),y=poly(b),keys=new Set([...x.keys(),...y.keys()]);return [...keys].every(k=>Math.abs((x.get(k)||0)-(y.get(k)||0))<1e-9)}
function one(input,answer,type,detail=false){try{if(type==='number')return {correct:Math.abs(fraction(input)-fraction(answer))<1e-10};if(type==='ordered_terms')return {correct:clean(input)===clean(answer)};return {correct:same(input,answer)}}catch(error){return {manualCheck:true,correct:false,...(detail||/^(exponent_|expression_)/.test(error.message)?{reason:error.message||'unsupported_expression'}:{})}}}
const invalidBlankReasons=new Set(['token','factor','tail','number_syntax','exponent_syntax','ambiguous_division','character','syntax','bracket','zero_denominator','divide_by_zero','condition_syntax','not_numeric']);
function blankVerdict(value,fn){if(!String(value??'').trim())return {correct:false,unanswered:true};const result=fn();return result.manualCheck&&invalidBlankReasons.has(result.reason)?{...result,invalidInput:true}:result}
function summarizeBlanks(results){if(results.every(r=>r.correct))return {correct:true};if(results.some(r=>!r.correct&&!r.manualCheck&&!r.unanswered&&!r.invalidInput))return {correct:false,blankResults:results};if(results.some(r=>r.invalidInput))return {correct:false,manualCheck:true,reason:results.find(r=>r.invalidInput).reason,invalidInput:true,blankResults:results};if(results.some(r=>r.unanswered))return {correct:false,unanswered:true,blankResults:results};return {correct:false,manualCheck:true,reason:'blank_requires_review',blankResults:results}}
export function score(question,inputs,{scoringPolicyVersion=CURRENT_SCORING_POLICY_VERSION}={}){const type=question.answerType,ans=question.answer;
  if(!supportedScoringPolicy(scoringPolicyVersion))return {correct:false,manualCheck:true,reason:'unsupported_scoring_policy'};
  if(isSingleChoice(question))return scoreChoice(question,inputs);
  if(type==='rational_expression')return scoringPolicyVersion>=3&&inputs.length===1?scoreRational(question,inputs[0],{strictForm:scoringPolicyVersion>=4}):{correct:false,manualCheck:true,reason:'unsupported_rational_policy'};
  if(['rational_conditions','rational_solutions'].includes(type))return scoringPolicyVersion>=3&&inputs.length===1?scoreConditions(question,inputs[0]):{correct:false,manualCheck:true,reason:'unsupported_rational_policy'};
  if(type==='rational_multiple_blank'){
    if(scoringPolicyVersion<3||!Array.isArray(question.blankPolicies)||inputs.length!==question.blankPolicies.length)return {correct:false,manualCheck:true,reason:'unsupported_rational_policy'};
    const results=question.blankPolicies.map((policy,index)=>scoringPolicyVersion>=4?blankVerdict(inputs[index],()=>score({...policy,answer:question.answer[index]},[inputs[index]],{scoringPolicyVersion})):score({...policy,answer:question.answer[index]},[inputs[index]],{scoringPolicyVersion}));
    if(scoringPolicyVersion>=4)return summarizeBlanks(results);
    if(results.some(result=>!result.correct&&!result.manualCheck))return scoringPolicyVersion>=4?{correct:false,blankResults:results}:{correct:false};
    const invalid=results.find(result=>result.manualCheck&&['ambiguous_division','character','syntax','bracket','zero_denominator','divide_by_zero','condition_syntax','not_numeric'].includes(result.reason));
    if(invalid)return {correct:false,manualCheck:true,reason:invalid.reason};
    if(results.some(result=>result.manualCheck))return {correct:false,manualCheck:true,reason:'blank_requires_review'};
    return {correct:true};
  }
  if(scoringPolicyVersion!==LEGACY_SCORING_POLICY_VERSION&&question.answerConstraint!=null){
    if(question.answerConstraint!=='fully_factored'||type!=='expression'||Array.isArray(ans)||inputs.length!==1)return {correct:false,manualCheck:true,reason:'unsupported_answer_constraint'};
    return checkFullyFactoredForm(inputs[0],ans,{fullyFactored:question.fullyFactored,strictContent:scoringPolicyVersion>=4});
  }
  if(type==='multiple_blank'||Array.isArray(ans)){const values=Array.isArray(ans)?ans:[ans];if(inputs.length!==values.length)return {correct:false};if(scoringPolicyVersion>=4)return summarizeBlanks(values.map((v,i)=>blankVerdict(inputs[i],()=>one(inputs[i],v,'expression',true))));let manual=false;const ok=values.every((v,i)=>{const r=one(inputs[i],v,'expression');manual||=r.manualCheck;return r.correct});return manual&&!ok?{manualCheck:true,correct:false}:{correct:ok}}return one(inputs[0],ans,type,scoringPolicyVersion>=4)}
export function scoreForFrozenPolicy(question,inputs,record){const frozen=questionForFrozenPolicy(question,record);return frozen.manualCheck?{correct:false,manualCheck:true,reason:frozen.reason}:score(frozen.question,inputs,{scoringPolicyVersion:frozen.version})}

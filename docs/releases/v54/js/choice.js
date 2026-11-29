import {reviewedShuffleAllowed} from './choiceShuffleReview.js';
export const isSingleChoice=question=>question?.questionType==='single_choice';

export function validateChoice(question){
  if(!isSingleChoice(question)||!Array.isArray(question.options)||question.options.length<2||question.options.length>26)return false;
  const ids=question.options.map(option=>option?.id);
  return ids.every(id=>typeof id==='string'&&id.trim().length>0)&&new Set(ids).size===ids.length&&
    question.options.every(option=>typeof option.text==='string'&&option.text.trim())&&
    Array.isArray(question.correctOptionIds)&&question.correctOptionIds.length===1&&ids.includes(question.correctOptionIds[0]);
}

export function scoreChoice(question,inputs){
  if(!validateChoice(question))return {correct:false,manualCheck:true,reason:'invalid_choice_question'};
  if(!Array.isArray(inputs)||inputs.length!==1||!question.options.some(option=>option.id===inputs[0]))return {correct:false,manualCheck:true,reason:'invalid_choice_answer'};
  return {correct:inputs[0]===question.correctOptionIds[0]};
}

export function optionOrder(question,seed){
  if(!validateChoice(question))throw Error('选择题选项无效');
  const ids=question.options.map(option=>option.id);
  const text=[question.question,...question.options.map(option=>option.text),question.explanation||''].join(' ');
  if(!reviewedShuffleAllowed(question)&&(!question.shuffleOptions||question.shuffleSafetyConfirmed!==true||/以上|上述|下列|前[一二三四]|[A-ZＡ-Ｚ]\s*(?:与|和|及|、|或)\s*[A-ZＡ-Ｚ]|选项\s*[A-ZＡ-Ｚ]|(?:答案|只有|选择)\s*[A-DＡ-Ｄ]|[A-DＡ-Ｄ]\s*(?:的|项)/i.test(text)))return ids;
  let hash=2166136261;
  for(const char of `${seed}:${question.id}`)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
  for(let i=ids.length-1;i>0;i--){hash=(Math.imul(hash,1664525)+1013904223)>>>0;const j=hash%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
  return ids;
}
export function freshOptionOrder(question,seed,previous){
  if(!reviewedShuffleAllowed(question))return optionOrder(question,seed);
  if(!globalThis.crypto?.getRandomValues)throw Error('无法安全生成选择题顺序，请重新打开页面。');
  const original=question.options.map(option=>option.id),value=new Uint32Array(1);
  if(!Array.isArray(previous)||previous.length!==original.length||new Set(previous).size!==original.length||previous.some(id=>!original.includes(id)))previous=null;
  for(let attempt=0;attempt<16;attempt++){
    const ids=[...original];
    for(let i=ids.length-1;i>0;i--){const limit=4294967296-(4294967296%(i+1));let count=0;do{globalThis.crypto.getRandomValues(value);if(++count>128)throw Error('无法安全生成选择题顺序。')}while(value[0]>=limit);const j=value[0]%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
    if(!previous||ids.some((id,index)=>id!==previous[index]))return ids;
  }
  const fallback=[...previous];fallback.push(fallback.shift());return fallback;
}

let libraryPromise;
const cache=new WeakMap();
const originals=new WeakMap();
let originalsPromise;
async function originalLibrary(){if(!originalsPromise)originalsPromise=fetch(new URL("../data/original-explanations.json",import.meta.url)).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>new Map(data.entries.map(e=>[e.questionId,e]))).catch(()=>new Map());return originalsPromise;}
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
async function signature(question){
  const payload={};for(const k of ['displayQuestion','options','question','questionType'])if(k in question)payload[k]=question[k];
  const bytes=new TextEncoder().encode(JSON.stringify(canonical(payload))),digest=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function library(){
  if(!libraryPromise)libraryPromise=(async()=>{const r=await fetch(new URL('../data/explanations.json',import.meta.url));if(!r.ok)throw Error('解析资源不可用');const data=await r.json();if(!Array.isArray(data.entries))throw Error('解析资源格式错误');const map=new Map();for(const item of data.entries){if(!item?.questionId||map.has(item.questionId))throw Error('解析题号重复');map.set(item.questionId,item)}return map})().catch(()=>new Map());
  return libraryPromise;
}
export async function prepareExplanations(questions){
  const [map,originalMap]=await Promise.all([library(),originalLibrary()]);await Promise.all(questions.map(async q=>{if(!q||cache.has(q))return;try{const item=map.get(q.id);const sig=await signature(q),original=originalMap.get(q.id);if(original?.questionSignature===sig&&(original.body||original.images?.length)&&original.source)originals.set(q,original);if(!item||item.questionSignature!==sig||!Array.isArray(item.steps)||!item.steps.length||!item.finalAnswer||!item.hint||!Array.isArray(item.commonMistakes)||!item.methodSummary){cache.set(q,null);return}cache.set(q,item)}catch{cache.set(q,null)}}));
}
export function explanationFor(q){return cache.get(q)||null}

export function originalExplanationFor(q){return originals.get(q)||null}

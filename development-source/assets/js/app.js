import {prepareExplanations,explanationFor,originalExplanationFor} from './explanations.js';
import {importQuestions,get,put,all,openDB,setting,runQuestionBankFixMigration,LEARNING_SESSION_LOCK,dataSafetyStatus,readLearningData,commitPreparedLearningData,updateAnswerAtomically,putAnswerDraft,ensureTaskChoiceSnapshots} from './db.js';
import {newLearningLoop,answerVisible,revealAllowed,correctionHint,applyCorrection} from './learningLoop.js';
import {today,getOrCreateToday,getDailyWorkload,summarizeDailyWorkload,CARRYOVER_START_SETTING,questionsFor,enabledPoints,saveLearningScope} from './questionEngine.js';
import {scoreForFrozenPolicy} from './scoring.js';
import {isSingleChoice,validateChoice,optionOrder,freshOptionOrder} from './choice.js';
import {reviewedShuffleAllowed} from './choiceShuffleReview.js';
import {parseRational} from './rationalExpression.js';
import {freezeAttemptScoringPolicy} from './scoringPolicy.js';
import {recordWrong,recordReviewCorrect,afterWrong,afterReviewCorrect} from './wrongQuestions.js';
import {knowledgePointName} from './knowledgePoints.js';
import {updateKnowledge,afterKnowledge,summarizeTaskOutcomes} from './statistics.js';
import {formatMath,normalizeMathInput,displayClass,questionText} from './formatMath.js';
import {explanationBodyOverrides} from './formulaDisplayOverrides.js';
import {initPwaUpdates,showUpdateSuccess} from './updateManager.js';
import {initialAttemptPolicy,currentFirstCorrect as firstAttemptState,nextAttemptCount} from './attemptPolicy.js';

import {navigation,themeControl,scopeFields,bindScope,weekMarkup} from './ui.js';
globalThis.startupDiagnostics?.mark('应用模块执行');
const app=document.querySelector('#app');let task,questions,date,workload,activeMathInput=null,lastMathSelection=0,timerId,actionBusy=false;
globalThis.addEventListener?.('learning-data-stale',()=>{
  if(document.querySelector('#learning-data-stale'))return;
  const notice=document.createElement('section');
  notice.id='learning-data-stale';
  notice.setAttribute('role','alert');
  notice.className='confirm-overlay';
  notice.innerHTML='<div class="confirm-panel"><h2>学习数据已恢复或变更</h2><p>当前页面的旧内容不能再保存。请先复制需要保留的输入，再重新载入。</p><button type="button">重新载入</button></div>';
  const inputs=[...document.querySelectorAll('[data-answer]')].map(input=>input.value).filter(Boolean);
  if(inputs.length){const preserved=document.createElement('textarea');preserved.readOnly=true;preserved.value=inputs.join('\n');notice.firstElementChild.insertBefore(preserved,notice.querySelector('button'))}
  notice.querySelector('button').onclick=()=>location.reload();
  document.body.append(notice);
});
let homeDate=null,rolloverTimer=null,screen='loading',dirtyInput=false,operation='',refreshPwaUpdates;
const updateBlockReason=()=>operation||(dirtyInput?'请先暂存正在输入的答案。':screen==='practice'?'请先返回任务首页。':screen==='correction'?'请先暂存并退出订正。':['home','recovery'].includes(screen)?'':'请先完成当前操作并返回首页。');
function setScreen(value){screen=value;dirtyInput=false;refreshPwaUpdates?.()}
function markDirty(){dirtyInput=true;refreshPwaUpdates?.()}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qAnswer=q=>Array.isArray(q.answer)?q.answer.join('；'):q.answer;
function originalPart(part){if(part.kind==='fraction')return `<span class="math-fraction" role="math"><span class="math-numerator">${formatMath(part.numerator)}</span><span class="math-denominator">${formatMath(part.denominator)}</span></span>`;return part.kind==='math'?`<span>${formatMath(part.value.replace(/\^\(([+-]?\d+)\)/g,'^$1'))}</span>`:`<span>${esc(part.value)}</span>`}
function originalCross(body){const lines=body.split(/\n+/),a=lines[0].trim().split(/\s+/),b=lines[2].trim().split(/\s+/);return `<div class="original-cross" aria-label="原件十字相乘图"><span>${formatMath(a[0])}</span><span></span><span>${formatMath(a[1])}</span><span></span><span>×</span><span></span><span>${formatMath(b[0])}</span><span></span><span>${formatMath(b[1])}</span></div>${lines.slice(3).map(line=>`<p>${formatMath(line)}</p>`).join('')}`}
function originalOptionMapping(q,original,orderOverride){if(!isSingleChoice(q)||!original.originalOptions?.length)return '';const snapshot=task.choiceOptionSnapshots?.[q.id]||q.options||[],order=orderOverride||task.choiceOptionOrders?.[q.id]||snapshot.map(x=>x.id);const valid=original.originalOptions.every(o=>snapshot.some(x=>x.id===o.label&&x.text===o.text)&&order.includes(o.label));if(!valid)return '<p class="small">原件与当前选项对应关系暂不可用，请联系家长核对。</p>';return `<p>原件选项与当前顺序对应：</p><ul>${original.originalOptions.map(o=>`<li>原件 ${esc(o.label)}：${formatMath(o.text)} · 当前 ${String.fromCharCode(65+order.indexOf(o.label))}</li>`).join('')}</ul>`}
function explanationMarkup(q,r,orderOverride){const original=originalExplanationFor(q);if(original?.v071Original){const ai=explanationFor(q);const pictures=original.images.map(name=>{const url=esc(new URL('../data/original-images/'+encodeURIComponent(name),import.meta.url).href);return `<a href="${url}" target="_blank" rel="noopener"><img class="original-solution-image" src="${url}" alt="原始解析截图，点击查看大图"></a>`}).join('');const body=original.body.split(/\n+/).map(line=>`<p>${formatMath(line)}</p>`).join('');const fallback=ai?`<details><summary>查看AI辅助解析（备用）</summary><p>以下内容由AI辅助生成。</p><p><b>提示：</b>${formatMath(ai.hint)}</p><ol>${ai.steps.map(step=>`<li>${formatMath(step)}</li>`).join('')}</ol><p><b>最终答案：</b>${formatMath(Array.isArray(ai.finalAnswer)?ai.finalAnswer.join('；'):ai.finalAnswer)}</p><h4>典型错误</h4><ul>${ai.commonMistakes.map(mistake=>`<li>${formatMath(mistake)}</li>`).join('')}</ul><p><b>方法总结：</b>${formatMath(ai.methodSummary)}</p></details>`:'';return `<section class="explanation-detail"><h3>原始解析</h3><p class="small">资料来源：${esc(original.source)}</p>${body}<details><summary>查看原件截图对照（点击图片放大）</summary>${pictures}</details>${fallback}</section>`;}if(original){const content=original.sections?.length?original.sections.map(section=>`<section><h4>【${esc(section.label)}】</h4>${section.lines.map(line=>`<div class="original-line">${line.map(originalPart).join('')}</div>`).join('')}</section>`).join(''):original.body?(['Q0171','Q0175'].includes(q.id)?originalCross(original.body):(explanationBodyOverrides[q.id]||original.body).split(/\n+/).map(line=>`<p>${formatMath(line.replace(/\^\(([+-]?\d+)\)/g,'^$1'))}</p>`).join('')):'<p>原版解析暂不可用。</p>';const pictures=(original.images||[]).map(name=>{const url=esc(new URL('../data/original-images/'+encodeURIComponent(name),import.meta.url).href);return `<a href="${url}" target="_blank" rel="noopener"><img class="original-solution-image" src="${url}" alt="原件解析截图，点击查看大图"></a>`}).join('');return `<section class="explanation-detail"><h3>原始解析</h3><p class="small">资料来源：${esc(original.source)}</p>${originalOptionMapping(q,original,orderOverride)}${content}${pictures?`<details><summary>查看原件截图对照</summary>${pictures}</details>`:''}</section>`;}const e=explanationFor(q);if(!e)return '<p class="small">本题解析暂不可用，请联系家长核对。</p>';const option=isSingleChoice(q)?(task.choiceOptionSnapshots?.[q.id]||q.options||[]).find(x=>x.id===(r?.scoringQuestionPolicy?.correctOptionIds||q.correctOptionIds||[])[0]):null;const answer=isSingleChoice(q)?(option?.text||'正确选项内容暂不可用'):(Array.isArray(e.finalAnswer)?e.finalAnswer.join('；'):e.finalAnswer);return `<details class="explanation-detail"><summary>查看AI辅助解析</summary>${q.source==='独立原创'?'<p class="small">题目来源：独立原创</p>':''}<p>本解析由AI辅助生成，非原始教材或教师版解析，仅供学习参考。</p><h3>解题步骤</h3><ol>${e.steps.map(x=>`<li>${formatMath(x)}</li>`).join('')}</ol><p><b>最终答案：</b>${formatMath(answer)}</p><h3>典型错误</h3><ul>${e.commonMistakes.map(x=>`<li>${formatMath(x)}</li>`).join('')}</ul><p><b>方法总结：</b>${formatMath(e.methodSummary)}</p></details>`;}

function displayAnswer(q,values,orderOverride,snapshotOverride){
  if(!isSingleChoice(q))return (values||[]).filter(Boolean).join('；')||'不会 / 未作答';
  const id=values?.[0];if(!id)return '不会 / 未作答';
  const options=snapshotOverride||task.choiceOptionSnapshots?.[q.id]||q.options||[],order=orderOverride||task.choiceOptionOrders?.[q.id]||options.map(option=>option.id),index=order.indexOf(id),option=options.find(item=>item.id===id);
  return index<0||!option?'选项记录不可用':String.fromCharCode(65+index)+'. '+option.text;
}
function correctionHistory(q,r){
  const loop=r?.learningLoop||{},count=Number.isSafeInteger(loop.validCorrections)?loop.validCorrections:0,attempts=Array.isArray(loop.correctionAttempts)?loop.correctionAttempts:[],byNumber=new Map(attempts.map(a=>[a.number,a]));
  const entries=Array.from({length:count},(_,i)=>{const a=byNumber.get(i+1);if(!a)return `<li>第 ${i+1} 次：历史未记录逐次答案及判定。</li>`;const snapshot=a.choiceSnapshot,answer=isSingleChoice(q)&&(!snapshot?.order||!snapshot?.options)?'历史未记录选项顺序':displayAnswer(q,a.answer,snapshot?.order,snapshot?.options);return `<li>第 ${i+1} 次：${formatMath(answer)} · ${a.correct?'正确':'错误'} · ${esc(new Date(a.at).toLocaleString())} · ${a.hintViewed?'已查看提示':'未查看提示'} · ${a.answerViewed?'已查看答案':'未查看答案'}</li>`}).join('');
  const labels={independent:'无提示自主订正',hint:'提示后订正',answer:'查看答案后订正',historical_unknown:'历史完成方式未知',manual:'人工确认'};
  const last=attempts.find(a=>a.number===count),final=isSingleChoice(q)&&r?.finalAnswer&&(!last?.choiceSnapshot?.order||!last?.choiceSnapshot?.options)?'历史未记录选项顺序':r?.finalAnswer?displayAnswer(q,r.finalAnswer,last?.choiceSnapshot?.order,last?.choiceSnapshot?.options):r?.firstAttemptCorrect===true?displayAnswer(q,r.firstAnswer):'尚未完成';
  return `<div class="small">有效订正 ${count} 次${entries?`<ol>${entries}</ol>`:''}<p>最终答案：${formatMath(final)} · 完成方式：${esc(labels[loop.outcome]|| (r?.manualDecision?'家长人工确认':r?.corrected?'历史未知':r?.firstAttemptCorrect===true?'首次作答正确':'尚未完成'))}</p></div>`;
}
/* Display-only compatibility recheck for records created before harmless format normalization. It never rewrites history or statistics. */
const currentFirstCorrect=(q,r)=>firstAttemptState(q,r,(question,values)=>scoreForFrozenPolicy(question,values,r).correct===true);
const answers=async()=> (await all('answers')).filter(x=>x.date===date);
const record=q=>get('answers',`${date}:${q.id}`);
const newAttempt=(q,fields)=>({...fields,...freezeAttemptScoringPolicy(task,q.id)});
const isInitialSubmitted=r=>Boolean(r?.initialSubmitted||r?.resolved||r?.firstAttemptCorrect!==undefined||r?.firstAnswer!==undefined);
const needsCorrection=r=>isInitialSubmitted(r)&&(r?.firstAttemptCorrect===null&&!r.unanswered&&!r.invalidInput&&!r.manualResolved||((r?.firstAttemptCorrect===false||r?.manualDecision?.correct===false)&&!r.resolved));
const isFinalStage=()=>['review','correction','complete'].includes(task.phase);
const duration=ms=>{const s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60);return `${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};
const previousDate=date=>new Date(Date.UTC(...date.split('-').map((value,index)=>Number(value)-(index===1?1:0)))-86400000).toISOString().slice(0,10);
const checkinStreak=(checkins,from=today())=>{const dates=new Set(checkins.map(item=>item.date));let cursor=from,total=0;while(dates.has(cursor)){total++;cursor=previousDate(cursor)}return total};
function shell(html){homeDate=null;clearInterval(timerId);timerId=null;const immersive=['practice','correction'].includes(screen);
  app.className=immersive?'immersive':'workspace';
  app.innerHTML=`${immersive?'':navigation(screen==='settings'?'scope':'home')}<div class="shell">${themeControl()}${html}</div>`;
  app.querySelector('[data-nav="scope"]')?.addEventListener('click',event=>{event.preventDefault();settingsPage()});
  if(screen!=='home')app.querySelector('[data-nav="tasks"]')?.addEventListener('click',async event=>{event.preventDefault();await home();document.querySelector('#learning-records')?.scrollIntoView()})}
async function saveTask(){await put('dailyTasks',task)}
function startTimer(){const el=document.querySelector('#timer');if(!el||!task.startedAt||task.endedAt)return;const update=()=>el.textContent=`用时 ${duration(Date.now()-task.startedAt)}`;update();timerId=setInterval(update,1000)}
function inputsFor(q,old,orderOverride){
  if(isSingleChoice(q)){
    if(!validateChoice(q))return '<p role="alert">选择题数据不完整，请联系家长核查。</p>';
    const options=task.choiceOptionSnapshots?.[q.id]||q.options,ids=orderOverride||task.choiceOptionOrders?.[q.id]||optionOrder(q,date),selected=old?.currentInputs?.[0]||'';
    return `<div class="choice-list" role="radiogroup" aria-label="选择答案"><input type="hidden" data-answer="0" value="${esc(selected)}">${ids.map((id,index)=>{const option=options.find(item=>item.id===id);return `<button type="button" class="choice-option ${selected===id?'selected':''}" role="radio" aria-checked="${selected===id}" data-choice="${esc(id)}"><span>${String.fromCharCode(65+index)}.</span><span>${formatMath(option.text)}</span></button>`}).join('')}</div>`;
  }
  const count=['multiple_blank','rational_multiple_blank'].includes(q.answerType)?(Array.isArray(q.answer)?q.answer.length:1):1;return Array.from({length:count},(_,i)=>`<input data-answer="${i}" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" value="${esc(old?.currentInputs?.[i]||'')}" placeholder="答案${count>1?` ${i+1}`:''}">`).join('')
}
function bindChoices(){document.querySelectorAll('[data-choice]').forEach(button=>button.addEventListener('click',()=>{const input=document.querySelector('[data-answer]');input.value=button.dataset.choice;document.querySelectorAll('[data-choice]').forEach(item=>{const selected=item===button;item.classList.toggle('selected',selected);item.setAttribute('aria-checked',String(selected))});markDirty()}))}
function canShuffleCorrection(q){const saved=task.choiceOptionSnapshots?.[q.id];return reviewedShuffleAllowed(q)&&Array.isArray(saved)&&JSON.stringify(saved.map(({id,text})=>({id,text})))===JSON.stringify(q.options.map(({id,text})=>({id,text})))}
function choiceFeedback(q,r,orderOverride){
  if(!isSingleChoice(q)||!validateChoice(q))return '';
  const options=task.choiceOptionSnapshots?.[q.id]||q.options,ids=orderOverride||task.choiceOptionOrders?.[q.id]||optionOrder(q,date),selected=r?.firstAnswer?.[0];
  return `<div class="choice-list">${ids.map((id,index)=>{const option=options.find(item=>item.id===id),correct=(r?.scoringQuestionPolicy?.correctOptionIds||q.correctOptionIds).includes(id);return `<div class="choice-option ${correct?'choice-correct':id===selected?'choice-wrong':''}"><span>${String.fromCharCode(65+index)}.</span><span>${formatMath(option.text)}${correct?' ✓':id===selected?' ✗':''}</span></div>`}).join('')}</div>${explanationMarkup(q,r,orderOverride)}`;
}
function questionNav(index,records){
  const byId=new Map(records.map(row=>[row.questionId,row]));
  return `<nav class="question-nav" aria-label="题目跳转">${questions.map((q,i)=>{
    const row=byId.get(q.id),saved=row?.draftSaved,status=saved?(row.currentInputs?.some(Boolean)?'已暂存':'已留空'):'待做';
    return `<button type="button" data-go="${i}" class="${i===index?'active':''} ${saved?'saved':''}" aria-current="${i===index?'step':'false'}" aria-label="第 ${i+1} 题，${status}">${i+1}<small>${status}</small></button>`;
  }).join('')}</nav>`;
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function settledValues(){const inputs=[...document.querySelectorAll('[data-answer]')],deadline=Date.now()+900;while(Date.now()<deadline){const composing=inputs.some(input=>input.dataset.composing==='true'),latest=Math.max(0,...inputs.map(input=>Number(input.dataset.lastInputAt||0)));if(!composing&&Date.now()-latest>=120)break;await wait(25)}await wait(16);return inputs.map(input=>input.value.trim())}
function setActionDisabled(disabled){document.querySelectorAll('button').forEach(button=>{if(!button.closest?.('#app-update'))button.disabled=disabled})}
async function once(action,message='正在处理答题记录，请等待保存完成。'){
  if(actionBusy)return;
  actionBusy=true;operation=message;refreshPwaUpdates?.();setActionDisabled(true);
  try{return await action()}finally{actionBusy=false;operation='';setActionDisabled(false);refreshPwaUpdates?.()}
}
const workloadTarget=work=>work.batches.find(b=>b.needsSubmission)||work.batches.find(b=>b.corrections)||work.batches.at(-1);
async function startLatestBatch(){const current=await getDailyWorkload(),target=workloadTarget(current);return target?openBatch(target.date):home()}
async function refreshHomeForNewDay(){
  // Never replace an answer/settings/confirmation screen: unsaved input stays intact.
  if(!homeDate||homeDate===today()||document.hidden||actionBusy)return;
  return once(home);
}
function initDailyRollover(){
  if(rolloverTimer!==null)return;
  const check=()=>refreshHomeForNewDay().catch(error=>console.warn('跨日任务刷新失败，可稍后重试。',error));
  document.addEventListener('visibilitychange',check);
  globalThis.addEventListener?.('focus',check);globalThis.addEventListener?.('pageshow',check);
  rolloverTimer=setInterval(check,30000);
}

// Display-only month groups for the student learning records; task data and dates are unchanged.
export function groupStudentHistory(batches,currentDate){
  const months=new Map();
  for(const batch of [...batches].sort((a,b)=>b.date.localeCompare(a.date))){
    const month=batch.date.slice(0,7);
    if(!months.has(month))months.set(month,[]);
    months.get(month).push(batch);
  }
  const groups=[...months].map(([month,items])=>({month,batches:items}));
  const currentMonth=String(currentDate).slice(0,7);
  const opened=months.has(currentMonth)?currentMonth:groups[0]?.month;
  return groups.map(group=>({...group,open:group.month===opened}));
}
function studentHistoryMarkup(batches,currentDate){
  const groups=groupStudentHistory(batches,currentDate);
  if(!groups.length)return '<div class="batch-grid"></div>';
  const card=b=>`<article class="answer-key"><b>${b.isOverdue?'补做':'当天'} · ${b.date}</b><p class="small">${b.needsSubmission?`待做 ${b.remaining} 题 · 已暂存 ${b.total-b.remaining} 题 · 待提交`:b.corrections?`已提交 · 待订正/确认 ${b.corrections} 题`:'已提交'} · 共 ${b.total} 题</p><button class="secondary" data-batch="${b.date}">${b.needsSubmission?'继续本组':'查看结果/订正'}</button></article>`;
  return groups.map(group=>`<details class="history-month" data-student-history-month="${esc(group.month)}" ${group.open?'open':''}><summary><b>${esc(group.month)}</b><span>${group.batches.length} 组任务</span></summary><div class="history-days"><div class="batch-grid">${group.batches.map(card).join('')}</div></div></details>`).join('');
}
async function home(){
  try{workload=await getDailyWorkload()}catch(error){
    if(isScopeError(error)){showStartupError(error);return}
    throw error;
  }
  const checkins=await all('checkins'),pending=workload.batches.filter(b=>b.needsSubmission),target=pending[0]||workload.batches.find(b=>b.corrections)||workload.batches.at(-1);
  const label=pending.length?(target.remaining?`继续训练（待做${workload.remaining}题）`:'提交已暂存答案'):target?.corrections?'继续订正':'查看今日结果';
  const alerts=workload.anomalies.length?`<section class="answer-key" id="protected-task-warning"><b>部分历史任务需要人工核查</b>${workload.anomalies.map(item=>`<p class="small">${esc(item.message)}</p>`).join('')}${workload.anomalies.some(item=>item.blocksCheckin)?'<p class="small">仍可完成其他组。这些任务尚未核查，暂不能记为今日打卡。</p>':''}<button class="secondary" id="open-backup">前往家长模式备份</button></section>`:'';
  const current=workload.batches.find(b=>b.date===workload.date);
  const saved=pending.reduce((total,b)=>total+b.total-b.remaining,0),currentSaved=current?.needsSubmission?current.total-current.remaining:0;
  const progress=current?.submitted?100:current?100*currentSaved/current.total:0;
  const status=workload.anomalies.some(item=>item.blocksCheckin)?'任务待核查':pending.length?(pending.some(b=>b.task.startedAt||b.remaining<b.total)?'进行中':'未开始'):workload.batches.some(b=>b.corrections)?'待订正 / 确认':checkins.some(row=>row.date===workload.date)?'已打卡':'暂无可继续任务';
  const [allTasks,allAnswers]=await Promise.all([all('dailyTasks'),all('answers')]);
  const older=allTasks.filter(item=>item.date<workload.date&&!workload.batches.some(batch=>batch.date===item.date))
    .sort((a,b)=>b.date.localeCompare(a.date)).map(item=>[item,summarizeTaskOutcomes(item,allAnswers)]).filter(([,s])=>s.submitted);
  setScreen('home');
  shell(`<header><p class="eyebrow">七年级数学</p><h1 class="title">每日计算打卡</h1><p class="subtle">${workload.date} · 每天新增 12 题，未做题顺延</p></header>
  <section class="card hero"><div class="hero-row"><div><span class="tag">${status}</span><h2>今日训练</h2><strong class="hero-number" id="workload-remaining">${workload.remaining}</strong> 题待做
  <p>历史补做 ${workload.carryRemaining} 题 · 当天剩余 ${workload.newRemaining} 题</p></div>
  <div class="progress-ring" style="--pct:${progress}%"><div><b>${current?.submitted?current.total:currentSaved}/${current?.total??'—'}</b><small>${current?.submitted?'今日组已提交':current?'今日组已暂存':'今日组待核查'}</small></div></div></div>
  ${target?`<button id="start">${pending.length&&target===current&&!target.task.startedAt&&target.remaining===target.total?'开始今日训练':label}</button>`:''}</section>
  <div class="home-grid"><div class="metric">连续打卡<b>${checkinStreak(checkins)} 天</b></div><div class="metric">历史补做<b>${workload.carryRemaining} 题</b></div><div class="metric">待提交<b>${pending.length} 组</b></div><div class="metric">已暂存待提交<b>${saved} 题</b></div></div>
  ${weekMarkup(workload.date,checkins)}
  <div class="actions"><button class="secondary" id="settings">学习范围设置</button><button class="secondary" id="parent">家长统计</button></div>
  ${alerts}<section class="card" id="learning-records"><h2>学习记录</h2><p class="subtle small">每组统一判分。待提交任务全部提交后，按实际日期打卡。</p>${studentHistoryMarkup(workload.batches,workload.date)}
  ${older.length?`<details class="student-history"><summary>更早的任务（${older.length} 组）</summary>${older.map(([item,s])=>`<p>${esc(item.date)} · ${s.total} 题 · ${s.processing} <button class="secondary" data-past="${esc(item.date)}">查看逐题结果</button></p>`).join('')}</details>`:''}</section>`);
  app.querySelectorAll('[data-past]').forEach(button=>button.onclick=()=>once(async()=>{
    const entry=older.find(([item])=>item.date===button.dataset.past);
    if(!entry)return;
    task=entry[0];date=task.date;questions=await questionsFor(task);
    return reviewPage({readOnly:true});
  }));
  homeDate=workload.date;setScreen('home');
  const start=document.querySelector('#start');
  if(start)start.onclick=()=>once(startLatestBatch);
  document.querySelector('#open-backup')?.addEventListener('click',()=>location.href='./parent.html');
  document.querySelectorAll('[data-batch]').forEach(button=>button.onclick=()=>once(()=>openBatch(button.dataset.batch)));
  document.querySelector('#settings').onclick=settingsPage;document.querySelector('#parent').onclick=()=>location.href='./parent.html';
}
async function openBatch(batchDate){
  workload=await getDailyWorkload();const batch=workload.batches.find(b=>b.date===batchDate);if(!batch)throw Error('找不到这组任务');
  date=batchDate;task=await get('dailyTasks',date);questions=await questionsFor(task);if(![10,12].includes(questions.length))throw Error('任务数据不完整');
  if(task.phase==='submitting'){const existing=await answers();if(questions.some(q=>!isInitialSubmitted(existing.find(r=>r.questionId===q.id)))){alert('检测到旧版未完成的提交，统计可能已部分写入。请先到家长端导出备份并联系协助核查；本次未更改该任务。');return}}
  const choices=questions.filter(isSingleChoice);if(choices.length){const previousTasks=(await all('dailyTasks')).filter(t=>t.date<date).sort((a,b)=>b.date.localeCompare(a.date)),previousAnswers=(await all('answers')).filter(r=>r.date<date&&r.learningLoop?.choiceOrder).sort((a,b)=>b.date.localeCompare(a.date));const proposals=choices.map(q=>{const previousTask=previousTasks.find(t=>t.choiceOptionOrders?.[q.id]),previousAnswer=previousAnswers.find(r=>r.questionId===q.id),previous=previousAnswer&&(!previousTask||previousAnswer.date>=previousTask.date)?previousAnswer.learningLoop.choiceOrder:previousTask?.choiceOptionOrders[q.id];return {id:q.id,options:q.options,order:task.choiceOptionOrders?.[q.id]||(isFinalStage()?q.options.map(option=>option.id):freshOptionOrder(q,date,previous))}});task=await ensureTaskChoiceSnapshots(date,proposals)}
  if(batch.submitted){await restoreSubmittedCheckin();return batch.corrections?correctionPage():reviewPage()}
  if(!task.startedAt){task.startedAt=Date.now();await saveTask()}
  if(!batch.remaining)return finalCheckPage();
  // Resume at an unanswered question, not at a retained draft from yesterday.
  return questionPage(batch.remainingIndices.includes(task.currentIndex)?task.currentIndex:batch.remainingIndices[0]);
}
function toolKeys(q){const basic=['+','−','×','÷','/','(',')'],powers=['²','³','⁴','⁵','⁶','⁷','⁸','⁹','¹⁰','^'];if(['rational_conditions','rational_solutions'].includes(q.answerType))return [...basic,'≠','=','，'];return q.answerType==='number'?basic:[...basic,'|',...powers]}
function inputTools(q){if(isSingleChoice(q))return '';const hint=['rational_expression','rational_conditions','rational_solutions','rational_multiple_blank'].includes(q.answerType)?'<p class="small">分子或分母有多项时请加括号，例如 (x+1)/(x-1)。</p>':'';return `${hint}<p class="small math-live" id="math-live" aria-live="polite">数学表达式预览</p><div class="math-tools">${[...'1234567890',...toolKeys(q),'⌫'].map(k=>`<button type="button" data-key="${k}" ${k==='⌫'?'aria-label="退格"':''}>${k}</button>`).join('')}</div>`}
function bindTools(){const inputs=[...document.querySelectorAll('[data-answer]')];const remember=e=>{activeMathInput=e.currentTarget;lastMathSelection=activeMathInput.selectionStart??activeMathInput.value.length;};inputs.forEach(input=>{['focus','click','keyup','select'].forEach(event=>input.addEventListener(event,remember));input.addEventListener('input',event=>{input.dataset.lastInputAt=String(Date.now());remember(event);markDirty();const live=document.querySelector('#math-live');if(live)live.innerHTML='当前输入：'+formatMath(input.value)});input.addEventListener('compositionstart',()=>{input.dataset.composing='true';markDirty()});input.addEventListener('compositionend',event=>{input.dataset.composing='false';input.dataset.lastInputAt=String(Date.now());remember(event)})});document.querySelectorAll('[data-key]').forEach(button=>{const keepInputFocus=e=>e.preventDefault();button.addEventListener('pointerdown',keepInputFocus);button.addEventListener('mousedown',keepInputFocus);button.addEventListener('click',()=>{const input=activeMathInput&&document.contains(activeMathInput)?activeMathInput:inputs[0];if(!input||input.dataset.composing==='true')return;const start=input.selectionStart??lastMathSelection??input.value.length,end=input.selectionEnd??start,key=button.dataset.key,from=key==='⌫'&&start===end?Math.max(0,start-1):start,value=key==='⌫'?'':key;input.setRangeText(value,from,end,'end');const cursor=from+value.length;input.focus({preventScroll:true});input.setSelectionRange(cursor,cursor);lastMathSelection=cursor;input.dispatchEvent(new Event('input',{bubbles:true}));});});}
async function save(q,r){r.key=`${date}:${q.id}`;r.date=date;r.questionId=q.id;await putAnswerDraft(r)}

async function questionPage(index){setScreen('practice');if(workload)workload=await getDailyWorkload();const q=questions[index],rs=await answers(),old=rs.find(r=>r.questionId===q.id)||{},saved=rs.filter(r=>r.draftSaved),filled=saved.filter(r=>r.currentInputs?.some(Boolean)).length;task.currentIndex=index;await saveTask();shell(`<section class="card question-card"><div class="topline"><h1 class="question-heading">本组第 ${index+1} / ${questions.length} 题 · ${date}</h1><span id="timer" class="tag"></span></div><p class="subtle small">已暂存 ${saved.length}/${questions.length} · 已填写 ${filled} · 已暂存留空 ${saved.length-filled} · 待做 ${questions.length-saved.length}</p><progress class="progress" max="${questions.length}" value="${saved.length}" aria-label="本组已暂存进度"></progress>${workload?`<p class="subtle small">今日待做 ${workload.remaining} 题（补做 ${workload.carryRemaining} ＋ 当天 ${workload.newRemaining}）；本组已暂存的答案保留。</p>`:''}${questionNav(index,rs)}<span class="tag">${esc(knowledgePointName(q.knowledgePoint))}</span><div class="question ${displayClass(questionText(q))}">${formatMath(questionText(q))}</div><div class="answer-area">${inputsFor(q,old)}</div>${inputTools(q)}<p class="subtle small">答案仅暂存；可直接选择任意题目回看，最后统一提交判分。</p><div class="actions">${index?'<button class="secondary" id="prev">上一题</button>':''}<button id="next">${index===questions.length-1?'完成答题，检查并提交':'暂存并下一题'}</button><button class="warning" id="giveup">不会，暂时留空</button><button class="secondary" id="save-home">暂存并返回首页</button></div></section>`);startTimer();bindTools();bindChoices();app.querySelector('.question-card')?.scrollIntoView({block:'start'});document.querySelector('#next').onclick=()=>prepareDraft(q,index,false);document.querySelector('#giveup').onclick=()=>prepareDraft(q,index,true);document.querySelector('#save-home')?.addEventListener('click',()=>prepareDraft(q,index,false,'home'));document.querySelector('#prev')?.addEventListener('click',()=>prepareDraft(q,index,false,index-1));document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{const destination=Number(button.dataset.go);if(destination!==index)prepareDraft(q,index,false,destination)});}
function focusAnswerInput(){document.querySelector('[data-answer]')?.focus({preventScroll:true})}
function prepareDraft(q,index,giveUp,target){return once(async()=>{if(giveUp)return saveDraft(q,index,[],true,target);const values=await settledValues();if(q.answerType==='rational_expression'&&values[0]){try{parseRational(values[0])}catch(error){if(['ambiguous_division','character','syntax','bracket','zero_denominator','divide_by_zero'].includes(error.message)){alert(error.message==='ambiguous_division'?'除法后的乘积请加括号，例如 1/(2x) 或 (1/2)×x。':'输入格式不完整或分母为零，请检查符号和括号。');return}}}if(isSingleChoice(q)&&(!values[0]||!validateChoice(q))){alert('请选择一个有效选项。');return}const destination=target??(index===questions.length-1?null:index+1),label=target==='home'?'确认暂存并返回首页':destination===null?'确认暂存并检查':destination<index?'确认暂存并返回上一题':'确认暂存并下一题';confirmSubmit(values,()=>saveDraft(q,index,values,false,target),focusAnswerInput,label,q)})}
function confirmSubmit(values,onConfirm,onEdit,label='确认暂存',q,orderOverride){const read=q&&isSingleChoice(q)?displayAnswer(q,values,orderOverride):values.map(normalizeMathInput).join('；'),overlay=document.createElement('section');overlay.className='confirm-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','answer-confirm-title');overlay.innerHTML=`<div class="confirm-panel"><p class="eyebrow">提交前确认</p><h2 id="answer-confirm-title">系统读取为</h2><div class="answer-key confirm-read">${formatMath(read)||'（留空）'}</div><p class="subtle">请核对后再暂存，确认前不会跳转下一题。</p><div class="actions confirm-actions"><button id="confirm">${esc(label)}</button><button class="secondary" id="edit">继续修改</button></div></div>`;const close=()=>overlay.remove();overlay.querySelector('#confirm').onclick=event=>{event.preventDefault();event.stopPropagation();close();once(onConfirm)};overlay.querySelector('#edit').onclick=event=>{event.preventDefault();event.stopPropagation();close();onEdit()};document.body.append(overlay);overlay.querySelector('#confirm').focus({preventScroll:true});overlay.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();close();onEdit()}else if(event.key==='Tab'){event.preventDefault();overlay.querySelector(document.activeElement.id==='confirm'?'#edit':'#confirm').focus()}}}
async function saveDraft(q,index,values,gaveUp,target){const r=await record(q)||newAttempt(q,{startTime:Date.now()});r.currentInputs=values;r.draftSaved=true;r.gaveUp=gaveUp||values.every(v=>!v);r.feedback=null;await save(q,r);if(target==='home')return home();let destination=target??(index===questions.length-1?null:index+1);if(target===undefined&&date<today()){const saved=new Set((await answers()).filter(r=>r.draftSaved||isInitialSubmitted(r)).map(r=>r.questionId));const next=questions.findIndex((q,i)=>i>index&&!saved.has(q.id));const any=questions.findIndex(q=>!saved.has(q.id));destination=next>=0?next:any>=0?any:null;}return destination===null?finalCheckPage():questionPage(destination)}
async function finalCheckPage(){setScreen('practice');const rs=await answers(),drafts=rs.filter(r=>r.draftSaved).length,blank=questions.filter(q=>{const r=rs.find(x=>x.questionId===q.id);return !r?.currentInputs?.some(Boolean)}).length;shell(`<section class="card result"><p class="eyebrow">最终检查</p><h1 class="title">${drafts} / ${questions.length} 题已暂存</h1><p class="subtle">现在仍可直接选择任意题修改答案。点击“全部提交”后，计时停止，并统一显示每题作答状态及订正入口。</p>${questionNav(-1,rs)}<div class="home-grid"><div class="metric">已填写<b>${questions.length-blank} 题</b></div><div class="metric">留空（含未暂存）<b>${blank} 题</b></div><div class="metric">当前用时<b id="timer"></b></div></div><div class="actions"><button class="secondary" id="back">返回最后一题</button><button class="secondary" id="check-home">返回首页</button><button id="final-submit">全部提交并查看结果</button></div></section>`);startTimer();document.querySelector('#back').onclick=()=>once(()=>questionPage(questions.length-1));document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>once(()=>questionPage(Number(button.dataset.go))));document.querySelector('#final-submit').onclick=()=>once(finalSubmit,'正在提交本组，请等待保存完成。');document.querySelector('#check-home')?.addEventListener('click',()=>once(home));}
async function writeCheckin(records){
  let checkinDate=date,taskDates=[date],completed=records;
  if(await setting(CARRYOVER_START_SETTING,null)){
    // A later correction refreshes its existing receipt, never fabricates a
    // new completion for today while today's work is still outstanding.
    if(task.submittedOn&&task.submittedOn!==today()){
      const prior=await get('checkins',task.submittedOn);
      if(prior?.taskDates?.includes(date)){
        const rows=(await all('answers')).filter(r=>prior.taskDates.includes(r.date)&&isInitialSubmitted(r));
        await put('checkins',{...prior,firstCorrect:rows.filter(r=>r.firstAttemptCorrect===true).length,wrong:rows.filter(r=>r.firstAttemptCorrect===false).length,manual:rows.filter(r=>r.firstAttemptCorrect===null&&!r.unanswered&&!r.invalidInput&&!r.manualResolved).length,corrected:rows.filter(r=>r.corrected).length});
      }
    }
    const current=await getDailyWorkload();if(current.needsSubmission)return;
    checkinDate=today();
    taskDates=current.batches.filter(b=>b.task.submittedOn===checkinDate||b.date===checkinDate&&b.submitted).map(b=>b.date);
    if(!taskDates.length)return;
    completed=(await all('answers')).filter(r=>taskDates.includes(r.date)&&isInitialSubmitted(r));
  }
  const existing=await get('checkins',checkinDate),first=completed.filter(r=>r.firstAttemptCorrect===true).length,wrong=completed.filter(r=>r.firstAttemptCorrect===false).length,manual=completed.filter(r=>r.firstAttemptCorrect===null&&!r.unanswered&&!r.invalidInput&&!r.manualResolved).length;
  await put('checkins',{...existing,date:checkinDate,completedAt:existing?.completedAt||Date.now(),firstCorrect:first,wrong,manual,corrected:completed.filter(r=>r.corrected).length,taskDates,totalQuestions:completed.length});
}
async function restoreSubmittedCheckin(){if(!isFinalStage()||await get('checkins',date))return;const records=await answers();if(records.length===questions.length&&records.every(isInitialSubmitted))await writeCheckin(records)}
function clearlyInvalidInput(question,values){return values.some(value=>{const text=String(value||'').trim();if(!text)return false;if(/[@#$%&?]/.test(text))return true;let depth=0;for(const c of text){if(c==='(')depth++;else if(c===')'&&--depth<0)return true}if(depth!==0)return true;if(question.answerType==='number'&&question.questionType!=='single_choice'&&(/[a-z]/i.test(text)||/^[+-]?\d+\s*\/\s*0+$/.test(text)))return true;return false})}
async function finalSubmit(){
  // Capture and score before opening the write transaction. The transaction
  // rejects the prepared result if any learning row changed in the meantime.
  const snapshot=await readLearningData(),storedTask=snapshot.dailyTasks.find(t=>t.date===date);
  if(!storedTask||JSON.stringify(storedTask.questionIds)!==JSON.stringify(questions.map(q=>q.id)))throw Error('任务已发生变化，请返回首页重试。');
  const existing=new Map(snapshot.answers.filter(r=>r.date===date).map(r=>[r.questionId,r]));
  // v0.6.0 could write statistics before its answer row. The old submitting
  // marker is the only reliable warning; do not guess or silently recount.
  if(storedTask.phase==='submitting'&&questions.some(q=>!isInitialSubmitted(existing.get(q.id)))){const message='检测到旧版未完成的提交，统计可能已部分写入。请先导出备份并联系协助核查；本次未更改学习记录。';alert(message);throw Error(message)}
  for(const q of questions.filter(isSingleChoice)){const r=existing.get(q.id);if(!r?.gaveUp&&(!validateChoice(q)||!q.options.some(option=>option.id===r?.currentInputs?.[0]))){alert('请先为每道选择题选择有效选项。');return}}
  const now=Date.now(),day=today(),nextTask={...storedTask,phase:'review',submittedOn:storedTask.submittedOn||day,endedAt:storedTask.endedAt||now};
  const pendingMarker=snapshot.settings.find(item=>item.key==='pendingDisclosureRecovery'),pendingDisclosure=new Set(Array.isArray(pendingMarker?.value)?pendingMarker.value:[]);
  const wrong=new Map(snapshot.wrongQuestions.map(r=>[r.questionId,r])),stats=new Map(snapshot.knowledgeStats.map(r=>[r.questionId,r])),changedWrong=new Map(),changedStats=new Map(),submitted=[];
  for(const q of questions){let r=structuredClone(existing.get(q.id)||{currentInputs:[],draftSaved:true,gaveUp:true,startTime:nextTask.startedAt,...freezeAttemptScoringPolicy(nextTask,q.id)});
    if(isInitialSubmitted(r)){submitted.push(r);continue}
    const source=nextTask.items?.find(x=>x.questionId===q.id)?.sourceType,values=r.currentInputs||[],empty=r.gaveUp||!values.some(Boolean),verdict=empty?{unanswered:true}:scoreForFrozenPolicy(q,values,r),unanswered=Boolean(empty||verdict.unanswered),clearWrong=verdict.blankResults?.some(item=>!item.correct&&!item.manualCheck&&!item.unanswered&&!item.invalidInput),invalidInput=Boolean(!unanswered&&!clearWrong&&(clearlyInvalidInput(q,values)||verdict.invalidInput||verdict.manualCheck&&['ambiguous_division','character','syntax','bracket','zero_denominator','divide_by_zero','condition_syntax','not_numeric','exponent_syntax'].includes(verdict.reason))),policy=initialAttemptPolicy(invalidInput?{unanswered:true}:verdict);
    Object.assign(r,{key:`${date}:${q.id}`,date,questionId:q.id,unanswered,invalidInput,manualReason:verdict.manualCheck&&!invalidInput?verdict.reason||'unresolved':null,...(verdict.blankResults?{firstBlankResults:verdict.blankResults}:{}),submittedOn:day,submittedAt:now,attemptCount:1,initialSubmitted:true,learningLoop:{...newLearningLoop(),...(pendingDisclosure.has(`${date}:${q.id}`)?{legacyUnknown:true}:{})},firstAnswer:[...values],initialOutcome:unanswered?'unanswered':invalidInput?'invalid':verdict.manualCheck?'manual':verdict.correct?'correct':'wrong',manualCheck:Boolean(verdict.manualCheck&&!invalidInput),firstAttemptCorrect:policy.firstAttemptCorrect,resolved:policy.resolved,endTime:policy.resolved?nextTask.endedAt:null});
    if(policy.countsForStatistics){if(policy.recordsWrongQuestion){r.firstWrongRecorded=true;const next=afterWrong(wrong.get(q.id)||{questionId:q.id},day);wrong.set(q.id,next);changedWrong.set(q.id,next)}else if(source==='wrong_review'){const prior=wrong.get(q.id);if(prior&&!prior.mastered){const next=afterReviewCorrect(prior);wrong.set(q.id,next);changedWrong.set(q.id,next)}}const next=afterKnowledge(q,day,r.firstAttemptCorrect,stats.get(q.knowledgePoint));stats.set(q.knowledgePoint,next);changedStats.set(q.knowledgePoint,next)}
    submitted.push(r);
  }
  const allAnswers=[...snapshot.answers.filter(r=>r.date!==date),...submitted],tasks=snapshot.dailyTasks.map(t=>t.date===date?nextTask:t),start=snapshot.settings.find(s=>s.key===CARRYOVER_START_SETTING)?.value;
  let checkinDate=date,taskDates=[date],completed=submitted;
  if(start){const current=summarizeDailyWorkload(day,start,tasks,allAnswers);if(current.needsSubmission)taskDates=[];else{checkinDate=day;taskDates=current.batches.filter(b=>b.task.submittedOn===day||b.date===day&&b.submitted).map(b=>b.date);completed=allAnswers.filter(r=>taskDates.includes(r.date)&&isInitialSubmitted(r))}}
  const checkins=[];if(taskDates.length){const prior=snapshot.checkins.find(c=>c.date===checkinDate);checkins.push({...prior,date:checkinDate,completedAt:prior?.completedAt||now,firstCorrect:completed.filter(r=>r.firstAttemptCorrect===true).length,wrong:completed.filter(r=>r.firstAttemptCorrect===false).length,manual:completed.filter(r=>r.firstAttemptCorrect===null&&!r.unanswered&&!r.invalidInput&&!r.manualResolved).length,corrected:completed.filter(r=>r.corrected).length,taskDates,totalQuestions:completed.length})}
  const consumed=new Set(submitted.map(row=>row.key)),remainingPending=[...pendingDisclosure].filter(key=>!consumed.has(key));
  const changes={dailyTasks:[nextTask],answers:submitted,wrongQuestions:[...changedWrong.values()],knowledgeStats:[...changedStats.values()],checkins};
  if(pendingMarker&&remainingPending.length!==pendingDisclosure.size)changes.settings=[{key:'pendingDisclosureRecovery',value:remainingPending}];
  try{await commitPreparedLearningData(snapshot,changes)}catch(error){alert(`提交未完成，已保留暂存内容：${error.message}。请返回首页后重试。`);throw error}
  task=nextTask;return reviewPage();
}

async function reviewPage({readOnly=false}={}){await prepareExplanations(questions);setScreen('review');const rs=await answers(),byId=new Map(rs.map(r=>[r.questionId,r])),wrong=rs.filter(needsCorrection).length;shell(`<section class="card result"><p class="eyebrow">统一答案与订正</p><h1 class="title">本组已统一提交</h1><p class="subtle">任务来源：${date}。以下保留首次作答与订正状态；未完成订正时不会提前显示答案。</p><div class="answer-list">${questions.map((q,i)=>{const r=byId.get(q.id),firstState=currentFirstCorrect(q,r),pending=firstState===null,correct=firstState===true,rechecked=r?.firstAttemptCorrect===undefined&&correct,status=r?.unanswered?'首次未作答':r?.invalidInput?'输入格式有误':r?.manualDecision?(r.manualDecision.correct?'首次待确认，家长已确认正确':'首次待确认，家长已确认错误'):r?.manualResolved?'首次待确认，重新输入已通过':pending?'系统暂时无法可靠判断该题':correct?(rechecked?'首次作答：正确（按现行格式规则重新识别）':'首次作答：正确'):r?.corrected?'首次作答：不正确，已订正':'首次作答：不正确',note=r?.unanswered||r?.invalidInput||r?.manualResolved?'未计入首次正确率。':pending?'请重新输入或由家长确认。':correct?'':r?.corrected?'已完成订正':'需要订正',firstAnswer=displayAnswer(q,r?.firstAnswer);return `<article class="answer-key"><b>第 ${i+1} 题</b><div class="question small ${displayClass(questionText(q))}">${formatMath(questionText(q))}</div><div>${status}</div><div class="${correct||pending?'student-answer':'student-answer wrong-answer'}">你的首次答案：${formatMath(firstAnswer)}</div>${correctionHistory(q,r)}${answerVisible(r)?(isSingleChoice(q)?choiceFeedback(q,r):`<div class="standard-answer">标准答案：${formatMath(qAnswer(q))}</div>${explanationMarkup(q,r)}`):''}${note?`<div class="small">${note}</div>`:''}</article>`}).join('')}</div><div class="actions">${!readOnly&&rs.some(r=>r.manualCheck&&r.firstAttemptCorrect===null)?'<button class="secondary" id="pending-later">暂留待确认并查看完成页</button>':''}${readOnly?'':`<button id="correct">${wrong?`开始订正（${wrong}题）`:'返回完成页'}</button>`}<button class="secondary" id="back">返回任务汇总 / 继续下一组</button></div></section>`);const correctButton=document.querySelector('#correct');if(correctButton)correctButton.onclick=()=>once(async()=>{if(!wrong)return resultPage();task.phase='correction';await saveTask();return correctionPage()});document.querySelector('#back').onclick=home;document.querySelector('#pending-later')?.addEventListener('click',()=>once(async()=>{if(!rs.some(r=>r.firstAttemptCorrect===false&&!r.resolved)){task.phase='complete';await saveTask()}return resultPage()}));}
async function correctionPage(openHint=false){await prepareExplanations(questions);setScreen('correction');const rs=await answers(),r=rs.find(needsCorrection);if(!r)return finalize();const q=questions.find(x=>x.id===r.questionId);if(isSingleChoice(q)&&canShuffleCorrection(q)){
  const count=r.learningLoop?.validCorrections||0;
  if(!r.learningLoop?.choiceOrder||r.learningLoop.choiceOrderAttempt!==count){
    const previous=r.learningLoop?.choiceOrder||task.choiceOptionOrders?.[q.id]||q.options.map(option=>option.id),order=freshOptionOrder(q,date+':correction:'+count,previous);
    await updateAnswerAtomically(r,current=>({...current,learningLoop:{...(current.learningLoop||{version:1,validCorrections:0,invalidInputs:0,legacyUnknown:true}),choiceOrder:order,choiceOrderAttempt:count}}));return correctionPage();
  }
}const showAnswer=Boolean(r.learningLoop?.answerViewedAt),feedback=r.feedback?.kind==='correction'?`<div class="feedback bad">${esc(r.feedback.text)}</div>`:'',inputRecord={...r,currentInputs:r.correctionInputs||[]};let subtitle=r.learningLoop?.validCorrections?'请继续订正；如有提示或答案入口，可自行决定是否查看。':'请重新计算后提交；首次订正不会显示标准答案。',manualUI='';if(r.manualCheck&&r.firstAttemptCorrect===null){subtitle='系统暂时无法可靠判断这个答案，请检查输入格式后重新提交。';manualUI=`<div class="actions" style="margin-top:1rem;padding-top:1rem;border-top:1px dashed #ccc;"><p class="small" style="width:100%">系统无法判分，也可由家长协助判定：</p><button class="secondary" id="parent-correct">判为正确</button><button class="secondary" id="parent-wrong">判为错误</button></div>`;}if(showAnswer)subtitle='已查看参考答案，可继续订正。';shell(`<section class="card question-card"><div class="topline"><h1 class="question-heading">错题订正 · 第 ${questions.indexOf(q)+1} / ${questions.length} 题</h1><span class="tag">${esc(knowledgePointName(q.knowledgePoint))}</span></div><p class="small subtle">${date} · 待处理 ${rs.filter(needsCorrection).length} 题</p><div class="question ${displayClass(questionText(q))}">${formatMath(questionText(q))}</div><p class="subtle">${subtitle}</p><p class="small">首次答案：${formatMath(displayAnswer(q,r.firstAnswer))} · 有效订正 ${r.learningLoop?.validCorrections==null?'次数未知':r.learningLoop.validCorrections+' 次'}</p>${correctionHistory(q,r)}${r.learningLoop?.hintAvailableAt?(explanationFor(q)?.hint?`<details class="focus" id="ai-hint" ${openHint?'open':''}><summary>查看AI辅助提示</summary><p>此提示由AI辅助生成，仅供学习参考。</p><p>${formatMath(explanationFor(q).hint)}</p></details>`:`<p class="focus">提示：${formatMath(correctionHint(q))}</p>`):''}${showAnswer?(isSingleChoice(q)?choiceFeedback(q,r,canShuffleCorrection(q)?r.learningLoop?.choiceOrder:null):`<div class="answer-key">标准答案：${formatMath(qAnswer(q))}${explanationMarkup(q,r)}</div>`):''}<div class="answer-area">${inputsFor(q,inputRecord,canShuffleCorrection(q)?r.learningLoop?.choiceOrder:null)}</div>${inputTools(q)}${feedback}<div class="actions"><button id="submit">${r.manualCheck&&r.firstAttemptCorrect===null?'重新输入':'提交订正'}</button>${revealAllowed(r)?'<button class="secondary" id="reveal">查看答案及解析</button>':''}<button class="secondary" id="back">返回结果</button><button class="secondary" id="correction-home">暂存订正并返回首页</button></div>${manualUI}</section>`);bindTools();bindChoices();document.querySelector('#ai-hint summary')?.addEventListener('click',event=>{if(!r.learningLoop?.hintViewedAt){event.preventDefault();once(async()=>{await updateAnswerAtomically(r,current=>({...current,learningLoop:{...current.learningLoop,hintViewedAt:Date.now()}}));return correctionPage(true)})}});document.querySelector('#reveal')?.addEventListener('click',()=>once(async()=>{await updateAnswerAtomically(r,current=>({...current,learningLoop:{...current.learningLoop,answerViewedAt:Date.now()}}));return correctionPage()}));document.querySelector('#submit').onclick=()=>prepareCorrectionSubmit(q,r);document.querySelector('#back').onclick=()=>leaveCorrection(q,r,reviewPage);document.querySelector('#correction-home')?.addEventListener('click',()=>leaveCorrection(q,r,home));if(r.manualCheck&&r.firstAttemptCorrect===null){document.querySelector('#parent-correct').onclick=()=>once(()=>saveManualDecision(q,r,true));document.querySelector('#parent-wrong').onclick=()=>once(()=>saveManualDecision(q,r,false));}}
async function saveManualDecision(q,r,correct){
  const basis=prompt('请填写本次人工确认的依据：');if(basis===null)return correctionPage();if(!basis.trim()){alert('请填写确认依据。');return correctionPage()}
  const snapshot=await readLearningData(),current=snapshot.answers.find(item=>item.key===r.key);
  if(!current||JSON.stringify(current)!==JSON.stringify(r))throw Error('作答记录已变化，请重新打开本题。');
  const when=today(),next={...current,manualDecision:{correct,at:Date.now(),firstAnswer:[...(r.firstAnswer||[])],basis:basis.trim()},initialOutcome:current.initialOutcome||'manual',manualCheck:false,manualResolved:true,resolved:correct,feedback:null};
  if(correct)next.endTime=Date.now();else next.firstWrongRecorded=true;
  // A later parental decision is an effective result, not a new first attempt.
  const changes={answers:[next]};
  const previous=snapshot.wrongQuestions.find(item=>item.questionId===q.id);
  if(!correct)changes.wrongQuestions=[{...afterWrong(previous||{questionId:q.id},when),questionId:q.id}];
  await commitPreparedLearningData(snapshot,changes);return correctionPage();
}
function leaveCorrection(q,r,destination){
  return once(async()=>{
    if(!dirtyInput)return destination();
    const values=await settledValues();
    confirmSubmit(values,async()=>{await updateAnswerAtomically(r,current=>({...current,correctionInputs:values}));return destination()},focusAnswerInput,'确认暂存订正',q,canShuffleCorrection(q)?r.learningLoop?.choiceOrder:null);
  });
}
function prepareCorrectionSubmit(q,r){return once(async()=>{const values=await settledValues();if(isSingleChoice(q)&&!values[0]){alert('请选择一个选项。');return}confirmSubmit(values,()=>correctionSubmit(q,r,values),focusAnswerInput,'确认提交订正',q,canShuffleCorrection(q)?r.learningLoop?.choiceOrder:null)})}
async function correctionSubmit(q,r,values){
  const verdict=scoreForFrozenPolicy(q,values,r);
  if(r.manualCheck&&r.firstAttemptCorrect===null){
    const next={...r,correctionInputs:values,attemptCount:nextAttemptCount(r.attemptCount),initialOutcome:r.initialOutcome||'manual',manualResolutionAnswer:[...values]};
    if(verdict.manualCheck||verdict.invalidInput||!values.some(Boolean))next.feedback={kind:'correction',text:'输入暂时无法判定，请检查格式或由家长协助。'};
    else if(!verdict.correct)next.feedback={kind:'correction',text:'本次重新输入不正确，请检查后重试。'};
    else Object.assign(next,{manualCheck:false,manualResolved:true,manualResolutionCorrect:true,resolved:true,endTime:Date.now(),feedback:null});
    await updateAnswerAtomically(r,()=>next);return correctionPage();
  }
  const invalid=clearlyInvalidInput(q,values)||['ambiguous_division','character','syntax','bracket','zero_denominator','divide_by_zero','condition_syntax','not_numeric','exponent_syntax'].includes(verdict.reason);
  const choiceSnapshot=isSingleChoice(q)?{options:structuredClone(task.choiceOptionSnapshots?.[q.id]||q.options||[]),order:[...(canShuffleCorrection(q)?r.learningLoop?.choiceOrder||[]:task.choiceOptionOrders?.[q.id]||q.options.map(o=>o.id))]}:null;
  await updateAnswerAtomically(r,current=>applyCorrection(current,values,verdict,{invalid,choiceSnapshot}));return correctionPage();
}
async function finalize(){const rs=await answers();if(rs.some(needsCorrection))return correctionPage();await writeCheckin(rs);task.phase='complete';await saveTask();return resultPage()}
async function resultPage(){setScreen('review');const rs=await answers(),original=summarizeTaskOutcomes(task,rs),actualCheckin=await get('checkins',task.submittedOn||date),corrected=rs.filter(x=>x.corrected).length,firstWrong=rs.filter(r=>currentFirstCorrect(questions.find(q=>q.id===r.questionId),r)===false),manualPending=rs.filter(r=>r.firstAttemptCorrect===null&&!r.unanswered&&!r.invalidInput&&!r.manualResolved).length,unansweredCount=rs.filter(r=>r.unanswered).length,invalidCount=rs.filter(r=>r.invalidInput).length,correctionPending=rs.filter(needsCorrection).length;const weak={},sources={weakness:0,review:0,wrong_review:0,transfer:0};for(const r of firstWrong){const q=questions.find(x=>x.id===r.questionId);weak[q.knowledgePoint]=(weak[q.knowledgePoint]||0)+1}for(const item of(task.items||[]))sources[item.sourceType]=(sources[item.sourceType]||0)+1;shell(`<section class="card result"><p class="eyebrow">${actualCheckin?.taskDates?.includes(date)||actualCheckin?.date===date&&!actualCheckin.taskDates?'已打卡':'本组处理结果'} · ${date}</p><h1 class="title">共 ${questions.length} 题</h1><p class="subtle">总用时：${task.startedAt&&task.endedAt?duration(task.endedAt-task.startedAt):'—'}</p><div class="home-grid"><div class="metric">全组首次正确比例<b>${original.firstGroupRate===null?'历史数据不可用':`${(100*original.firstGroupRate).toFixed(1)}%`}</b><small>${original.correct}/${original.total} 题</small></div><div class="metric">已判分题正确率<b>${original.judgedAccuracy===null?'暂无有效判分':`${(100*original.judgedAccuracy).toFixed(1)}%`}</b><small>${original.correct}/${original.correct+original.wrong} 题</small></div><div class="metric">已订正<b>${corrected} 题</b></div></div>${manualPending?`<p class="focus">待确认 ${manualPending} 题</p>`:''}${unansweredCount?`<p class="focus">未作答 ${unansweredCount} 题</p>`:''}${invalidCount?`<p class="focus">输入格式有误 ${invalidCount} 题</p>`:''}${firstWrong.length?`<section class="answer-key"><b>首次作答需要复习：${firstWrong.length} 题</b>${firstWrong.map(r=>{const q=questions.find(x=>x.id===r.questionId),number=questions.indexOf(q)+1,yourAnswer=displayAnswer(q,r.firstAnswer);return `<div class="small">第 ${number} 题 · ${esc(knowledgePointName(q.knowledgePoint))} · ${r.corrected?'已订正':'待订正'}<br><span class="wrong-answer">你的首次答案：${formatMath(yourAnswer)}</span>${answerVisible(r)?`<br><span class="standard-answer">标准答案：${formatMath(qAnswer(q))}</span>`:''}</div>`}).join('')}</section>`:'<p class="focus">本次没有已判定的首次错误。</p>'}<p class="subtle">今日训练构成：弱项强化 ${sources.weakness||0} 题 · 普通复习 ${sources.review||0} 题 · 错题回炉 ${sources.wrong_review||0} 题 · 知识迁移 ${sources.transfer||0} 题</p><p class="focus">今天需要多复习：${esc(Object.keys(weak).map(knowledgePointName).join('、')||'今天的基础很扎实')}</p><div class="actions">${correctionPending?'<button id="correct">继续订正/确认</button>':''}<button class="secondary" id="details">查看逐题结果</button><button class="secondary" id="back">返回任务汇总 / 继续下一组</button></div></section>`);document.querySelector('#correct')?.addEventListener('click',correctionPage);document.querySelector('#details').onclick=reviewPage;document.querySelector('#back').onclick=home}
async function settingsPage(){
  setScreen('settings');
  const [enabled,bank]=await Promise.all([enabledPoints(),all('questions')]);
  shell(`<section class="card"><p class="eyebrow">学习范围</p><h1 class="title">已学习的知识点</h1><p class="subtle">保存后用于尚未生成的每日任务。</p><div class="answer-area">${scopeFields(enabled)}</div><p id="scope-status" class="subtle" role="status"></p><div class="actions"><button id="save-settings">保存设置</button><button class="secondary" id="cancel">返回</button></div></section>`);
  const status=document.querySelector('#scope-status'),button=document.querySelector('#save-settings');
  const {selected,refresh}=bindScope(app.querySelector('.answer-area'),bank,status,button);
  button.onclick=async()=>{
    button.disabled=true;
    try{await saveLearningScope(selected());await home();initDailyRollover()}
    catch(error){refresh();status.textContent+=`。${error.message}`}
  };
  document.querySelector('#cancel').onclick=home;
}
const isScopeError=error=>['INSUFFICIENT_LEARNING_SCOPE','PROTECTED_INCOMPLETE_TASK'].includes(error?.code);
function showStartupError(error){
  setScreen('recovery');
  const label=error.code==='INSUFFICIENT_LEARNING_SCOPE'?'请调整学习范围':error.code==='PROTECTED_INCOMPLETE_TASK'?'这组任务需要人工核查':'暂时无法启动';
  const actions=isScopeError(error)?`<div class="actions">${error.code==='INSUFFICIENT_LEARNING_SCOPE'?'<button id="adjust-scope">调整学习范围</button>':''}<button class="secondary" id="open-backup">前往家长模式备份</button></div>`:'';
  shell(`<section class="card"><h1>${label}</h1><p>${esc(error.message)}</p>${actions}</section>`);
  document.querySelector('#adjust-scope')?.addEventListener('click',settingsPage);
  document.querySelector('#open-backup')?.addEventListener('click',()=>location.href='./parent.html');
}
async function startPracticeApp(){
  try{
    await openDB();
    globalThis.startupDiagnostics?.mark('数据库打开');
    const imported=await importQuestions({deferFixedQuestionSync:true});
    globalThis.startupDiagnostics?.mark('题库同步完成');
    await runQuestionBankFixMigration(imported.incoming||[]);
    globalThis.startupDiagnostics?.mark('题库迁移完成');
    date=today();
    workload=await getDailyWorkload();
    globalThis.startupDiagnostics?.mark('每日任务初始化');
    if(!workload.anomalies.some(item=>item.date===date)){
      task=await getOrCreateToday();
      questions=await questionsFor(task);
      if(![10,12].includes(questions.length))throw Error('今日任务生成失败');
      await restoreSubmittedCheckin();
    }
    await home();
    if(screen==='home'&&location.hash==='#scope')await settingsPage();
    if(location.hash==='#learning-records')document.querySelector('#learning-records')?.scrollIntoView();
    const historyDate=location.hash.match(/^#task=(\d{4}-\d{2}-\d{2})$/)?.[1];
    if(historyDate){
      const historical=await get('dailyTasks',historyDate);
      if(historical&&summarizeTaskOutcomes(historical,[]).submitted){
        task=historical;date=historyDate;questions=await questionsFor(task);
        await reviewPage({readOnly:true});
      }
    }
    globalThis.startupDiagnostics?.complete();
    const safety=await dataSafetyStatus();if(safety.migration?.ok!==false)await showUpdateSuccess();
    initDailyRollover();
  }catch(error){showStartupError(error);globalThis.startupDiagnostics?.fail('启动初始化失败');console.error(error)}
  refreshPwaUpdates=initPwaUpdates({getBlockReason:updateBlockReason});
}
async function boot(){
  try{
  const locks=globalThis.navigator?.locks;
  if(!locks){globalThis.startupDiagnostics?.mark('学习锁不可用');return await startPracticeApp()}
  await locks.request(LEARNING_SESSION_LOCK,{mode:'shared'},async()=>{
    globalThis.startupDiagnostics?.mark('学习锁已获得');
    const active=new Promise(resolve=>globalThis.addEventListener('pagehide',resolve,{once:true}));
    globalThis.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
    await startPracticeApp();
    await active;
  });
  }catch(error){globalThis.startupDiagnostics?.fail('启动请求失败');console.error(error)}
}
boot();

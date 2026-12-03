import {isFormalAttempt} from './coverage.js';
import {originalAttemptState} from './statistics.js';
import {answerVisible} from './learningLoop.js';
import {knowledgePointName} from './knowledgePoints.js';
import {questionText,formatMath} from './formatMath.js';
import {escapeHtml as esc,dateOffset} from './ui.js';
import {historicalSubmissionCount} from './dashboardCharts.js';
import {prepareExplanations,explanationFor,originalExplanationFor} from './explanations.js';

const time=value=>{
  if(typeof value==='number'&&Number.isFinite(value)&&value>0)return value;
  if(typeof value==='string'&&value.includes('T')){const parsed=Date.parse(value);if(Number.isFinite(parsed))return parsed}
  return null;
};
const eventDate=(row,task)=>row.submittedOn||task?.submittedOn||row.date||'';
const displayTime=value=>{const t=time(value);return t?new Date(t).toLocaleString('zh-CN'):'时间未知'};
const values=value=>Array.isArray(value)?value.map(String).join('；'):value==null?'':String(value);
function recordedAnswer(question,value,options){
  if(question.questionType!=='single_choice')return values(value)||'未记录';
  const id=Array.isArray(value)?value[0]:value;
  if(!id)return '未记录';
  const option=(options||[]).find(item=>item.id===id);
  return option?option.text:'选项身份 '+id+'（历史选项内容未知）';
}
const legacyCount=historicalSubmissionCount;
export function repeatedErrorData({answers,tasks,bank,wrongQuestions=[],today,days=0}){
  const taskMap=new Map(tasks.map(task=>[task.date,task])),questionMap=new Map(bank.map(q=>[q.id,q]));
  const dateOf=row=>eventDate(row,taskMap.get(row.date));
  const wrongMap=new Map(wrongQuestions.map(row=>[row.questionId,row]));
  const grouped=new Map(),keys=new Set(),cut=days?dateOffset(today,1-days):null;
  for(const row of answers){
    if(!isFormalAttempt(row)||!row.questionId)continue;
    const key=row.key||row.date+':'+row.questionId;
    if(keys.has(key))continue;keys.add(key);
    if(!grouped.has(row.questionId))grouped.set(row.questionId,[]);
    grouped.get(row.questionId).push(row);
  }
  const result=[];
  for(const [id,all] of grouped){
    const question=questionMap.get(id);if(!question)continue;
    all.sort((a,b)=>dateOf(a).localeCompare(dateOf(b))||(time(a.submittedAt)||0)-(time(b.submittedAt)||0));
    const selected=all.filter(row=>!cut||(dateOf(row)>=cut&&dateOf(row)<=today));
    const errors=selected.filter(row=>originalAttemptState(row)==='wrong');
    if(!errors.length)continue;
    const review=errors.filter(row=>taskMap.get(row.date)?.items?.find(item=>item.questionId===id)?.sourceType==='wrong_review').length;
    let again=0,uncertain=0,reviewAfter=0,reviewAfterMultiple=false;
    for(const row of errors){
      const submitted=time(row.submittedAt);
      const prior=all.filter(old=>old!==row&&old.corrected===true&&old.resolved===true&&!old.manualDecision&&!old.manualResolved);
      const matched=prior.filter(old=>submitted&&time(old.endTime)&&time(old.endTime)<submitted);
      if(matched.length){
        again++;
        if(taskMap.get(row.date)?.items?.find(item=>item.questionId===id)?.sourceType==='wrong_review'){reviewAfter++;if(matched.some(old=>(old.learningLoop?.validCorrections||0)>=2||(legacyCount(old)||0)>=2))reviewAfterMultiple=true;}
      }
      else if(prior.some(old=>dateOf(old)<=dateOf(row)&&(!submitted||!time(old.endTime))))uncertain++;
    }
    const effective=selected.reduce((n,row)=>n+(Number.isSafeInteger(row.learningLoop?.validCorrections)?row.learningLoop.validCorrections:0),0);
    const legacy=selected.reduce((n,row)=>n+(legacyCount(row)||0),0);
    const multipleEffective=selected.some(row=>(row.learningLoop?.validCorrections||0)>=2);
    const multipleLegacy=selected.some(row=>(legacyCount(row)||0)>=2);
    let streak=0;
    const orderUnknown=selected.some((row,index)=>index>0&&dateOf(row)===dateOf(selected[index-1])&&(!time(row.submittedAt)||!time(selected[index-1].submittedAt)));
    for(const row of [...selected].reverse()){const state=originalAttemptState(row);if(state==='correct')streak++;else break}
    const distinctDates=new Set(errors.map(row=>row.date).filter(Boolean));
    const locked=all.some(row=>!row.resolved&&!answerVisible(row)&&['wrong','manual'].includes(originalAttemptState(row)));
    result.push({id,question,records:selected,attempts:selected.length,errors:errors.length,review,reviewAfter,reviewAfterMultiple,again,uncertain,effective,legacy,multipleEffective,multipleLegacy,repeatedDates:distinctDates.size>=2,lastError:dateOf(errors.at(-1)),streak:orderUnknown?null:streak,locked,wrongRecord:wrongMap.get(id)});
  }
  return result;
}
export function renderRepeatedErrors(container,data){
  const section=document.createElement('section');section.className='card';section.innerHTML='<h2>反复错题追踪</h2><p class="subtle small">按提交日筛选，缺少提交日时采用任务日；题目数量按题号去重。缺少时间证据的订正后再错单列待核实。统计不改变复习安排。</p><label>时间范围 <select data-repeat-period><option value="0">全部历史</option><option value="7">最近 7 天</option><option value="30">最近 30 天</option></select></label> <label>排序 <select data-repeat-sort><option value="errors">首答错误次数</option><option value="review">复习再错次数</option><option value="corrections">有效订正次数</option><option value="date">最近错误日期</option></select></label><div data-repeat-summary></div><div data-repeat-list></div>';
  container.append(section);
  const period=section.querySelector('[data-repeat-period]'),sort=section.querySelector('[data-repeat-sort]'),list=section.querySelector('[data-repeat-list]');
  sort.add(new Option('历史订正提交次数','legacy'));
  function render(){
    const items=repeatedErrorData({...data,days:Number(period.value)}),counts=key=>items.filter(row=>row[key]).length;
    section.querySelector('[data-repeat-summary]').innerHTML=`<p>单次练习有效订正至少两次 ${counts('multipleEffective')} 道 · 历史多次提交 ${counts('multipleLegacy')} 道 · 跨任务日期重复首错 ${counts('repeatedDates')} 道 · 订正成功后再错 ${counts('again')} 道 · 错题复习再错 ${counts('review')} 道 · 先后关系待核实 ${counts('uncertain')} 道</p>`;
    items.sort((a,b)=>(sort.value==='date'?b.lastError.localeCompare(a.lastError):sort.value==='review'?b.review-a.review:sort.value==='corrections'?b.effective-a.effective:sort.value==='legacy'?b.legacy-a.legacy:b.errors-a.errors)||a.id.localeCompare(b.id));
    list.innerHTML=items.map(row=>`<details class="answer-key"><summary>${esc(row.id)} · ${esc(knowledgePointName(row.question.knowledgePoint))} · 首错 ${row.errors} 次 ${row.reviewAfterMultiple?' · 重点关注':''}</summary>
      <div class="question small">${formatMath(questionText(row.question))}</div><p class="small">练习 ${row.attempts} 次 · 首错 ${row.errors} 次 · 新版有效订正 ${row.effective} 次 · 历史可确认提交 ${row.legacy} 次 · 订正后再错 ${row.again} 次${row.uncertain?' · 先后待核实 '+row.uncertain+' 次':''} · 复习再错 ${row.review} 次 · 最近 ${esc(row.lastError)} · 最近连续首答正确 ${row.streak===null?'顺序未知':row.streak+' 次'}</p>
      ${row.records.map(record=>{const task=data.tasks.find(t=>t.date===record.date),item=task?.items?.find(x=>x.questionId===row.id),attempts=record.learningLoop?.correctionAttempts||[],visible=!row.locked&&answerVisible(record),source=item?.sourceType==='wrong_review'?'错题复习':item?.sourceType?'训练':'任务来源未知',state=originalAttemptState(record);
        return `<details><summary>${esc(eventDate(record,task))} · ${source} · ${esc(({correct:'首次正确',wrong:'首次错误',unanswered:'未作答',invalid:'无效输入',manual:'待人工确认',unavailable:'历史未知'})[state])}</summary><p>任务日 ${esc(record.date)} · 提交 ${displayTime(record.submittedAt)} · 首答 ${row.locked&&state==='correct'?'暂不显示':formatMath(recordedAnswer(row.question,record.firstAnswer,task?.choiceOptionSnapshots?.[row.id]))}</p>
        <p>有效订正 ${Number.isSafeInteger(record.learningLoop?.validCorrections)?record.learningLoop.validCorrections:'未知'} 次 · 历史提交 ${legacyCount(record)??'未知'} 次 · 最终 ${record.corrected&&record.resolved?'已订正':record.resolved?'已处理':'未解决'} · 完成 ${displayTime(record.endTime)}${!row.locked&&record.finalAnswer!=null?' · 最终作答 '+formatMath(recordedAnswer(row.question,record.finalAnswer,task?.choiceOptionSnapshots?.[row.id])):''}</p>
        ${attempts.length?'<ol>'+attempts.map(a=>`<li>第 ${esc(a.number)} 轮 · ${a.correct===true?'正确':a.correct===false?'错误':'未知'} · 答案 ${row.locked?'暂不显示':formatMath(recordedAnswer(row.question,a.answer,a.choiceSnapshot?.options))} · ${displayTime(a.at)} · 提示 ${a.hintViewed===true?'已用':a.hintViewed===false?'未用':'未知'} · 答案查看 ${a.answerViewed===true?'已查看':a.answerViewed===false?'未查看':'未知'}</li>`).join('')+'</ol>':'<p class="small">逐轮答案、判定、时间和提示情况未知。</p>'}
        ${visible?`<div data-repeat-explanation="${esc(row.id)}">展开后加载答案与解析</div>`:'<p class="small">该题存在尚未解锁的记录，答案与解析暂不显示。</p>'}${row.locked?'':`<p><a href="./#task=${encodeURIComponent(record.date)}">查看该次逐题结果</a></p>`}</details>`;
      }).join('')}</details>`).join('')||'<p class="subtle">当前范围没有首次错误记录。</p>';
  }
  section.addEventListener('toggle',async event=>{
    const details=event.target;
    if(!details.open)return;
    const target=details.querySelector(':scope > [data-repeat-explanation]');
    if(!target||target.dataset.loaded)return;
    const question=data.bank.find(q=>q.id===target.dataset.repeatExplanation);
    if(!question)return;
    target.dataset.loaded='true';
    await prepareExplanations([question]);
    const original=originalExplanationFor(question),ai=explanationFor(question);
    const answer=question.questionType==='single_choice'?(question.options||[]).filter(option=>(question.correctOptionIds||[]).includes(option.id)).map(option=>option.text).join('；'):values(question.displayAnswer||question.answer);
    const part=p=>p.kind==='fraction'?`<span class="math-fraction"><span class="math-numerator">${formatMath(p.numerator)}</span><span class="math-denominator">${formatMath(p.denominator)}</span></span>`:p.kind==='math'?formatMath(p.value):esc(p.value);
    const originalBody=original?.sections?.length?original.sections.map(section=>`<section><h4>${esc(section.label)}</h4>${section.lines.map(line=>`<div class="original-line">${line.map(part).join('')}</div>`).join('')}</section>`).join(''):original?.body?original.body.split(/\n+/).map(line=>`<p>${formatMath(line)}</p>`).join(''):'';
    const images=(original?.images||[]).map(name=>{const url=new URL('../data/original-images/'+encodeURIComponent(name),import.meta.url).href;return `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="original-solution-image" src="${esc(url)}" alt="原始解析截图"></a>`}).join('');
    const aiBody=ai?`<details><summary>AI 辅助解析</summary><p>由 AI 辅助生成，仅供参考。</p><p>提示：${formatMath(ai.hint)}</p><ol>${ai.steps.map(step=>`<li>${formatMath(step)}</li>`).join('')}</ol><p>最终答案：${formatMath(values(ai.finalAnswer))}</p><h4>典型错误</h4><ul>${ai.commonMistakes.map(item=>`<li>${formatMath(item)}</li>`).join('')}</ul><p>方法总结：${formatMath(ai.methodSummary)}</p></details>`:'';
    target.innerHTML=`<p class="standard-answer">标准答案：${formatMath(answer||'暂不可用')}</p>${original?`<section class="explanation-detail"><h3>原始解析</h3><p class="small">来源：${esc(original.source)}</p>${originalBody}${images}</section>`:''}${aiBody}${!original&&!ai?'<p class="small">解析暂不可用。</p>':''}`;
  },true);
  period.onchange=render;sort.onchange=render;render();
}

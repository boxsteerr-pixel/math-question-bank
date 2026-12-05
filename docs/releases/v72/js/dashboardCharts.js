import {originalAttemptState, summarizeTaskOutcomes, summarizeKnowledge} from './statistics.js';
import {summarizeCorrectionStages} from './learningLoop.js';
import {isFormalAttempt} from './coverage.js';
import {knowledgePointName} from './knowledgePoints.js';
import {chapters, dateOffset, escapeHtml as esc} from './ui.js';

export const outcomeLabels = {
  correct:'首次正确', wrong:'首次错误', unanswered:'未作答', invalid:'无效输入',
  manual:'系统待人工确认', unavailable:'历史数据不可用'
};
export const percent = (count,total) => total ? (100*count/total).toFixed(1)+'%' : '无有效数据';
const keys = Object.keys(outcomeLabels);
const sum = values => values.reduce((total,value) => total+value,0);
const countOutcomes = () => Object.fromEntries(keys.map(key => [key,0]));
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function dashboardData(tasks, answers) {
  const byDate = new Map();
  for (const row of answers) {
    const date = row.date || String(row.key||'').slice(0,10);
    if (!byDate.has(date)) byDate.set(date,[]);
    byDate.get(date).push(row);
  }
  const total = countOutcomes(), days = new Map();
  let undated = 0;
  for (const task of tasks) {
    const rows = byDate.get(task.date)||[], data = summarizeTaskOutcomes(task,rows);
    if (!data.submitted || !data.total) continue;
    const reported = [...new Set(rows.map(row => row.submittedOn).filter(date => datePattern.test(date)))];
    const date = datePattern.test(task.submittedOn)?task.submittedOn:reported.length===1?reported[0]:null;
    if (date && !days.has(date)) days.set(date,{date, groups:0, ...countOutcomes()});
    const day = days.get(date);
    if (day) day.groups++;
    else undated += data.total;
    for (const key of keys) {
      total[key] += data[key];
      if (day) day[key] += data[key];
    }
  }
  return {total, undated, days:[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}

// Missing per-round verdicts remain unknown even when the final correction is known.
export function correctionEvidence(row) {
  const loop=row.learningLoop, count=loop?.validCorrections;
  const attempts=Array.isArray(loop?.correctionAttempts)?loop.correctionAttempts:[];
  const validCount=loop?.version===1&&Number.isSafeInteger(count)&&count>=0;
  const knownFinal=row.corrected===true&&row.resolved===true&&!row.manualDecision&&!row.manualResolved;
  const validAttempts=validCount&&attempts.every(a=>Number.isSafeInteger(a.number)&&a.number>=1&&a.number<=count&&typeof a.correct==='boolean')&&new Set(attempts.map(a=>a.number)).size===attempts.length;
  const consistent=validAttempts&&(!knownFinal||count>0)&&!attempts.some(a=>a.correct&&(!knownFinal||a.number!==count))&&
    !(knownFinal&&attempts.length===count&&!attempts.some(a=>a.number===count&&a.correct));
  const complete=consistent&&attempts.length===count&&(!knownFinal||attempts.some(a=>a.number===count&&a.correct));
  const recoverable=consistent&&attempts.length<count&&!loop.legacyUnknown&&!row.manualDecision&&!row.manualResolved&&
    ((knownFinal&&count>0&&['independent','hint','answer'].includes(loop.outcome))||
     (row.resolved===false&&!row.corrected&&!loop.outcome));
  const conflicting=validCount&&attempts.length>0&&!consistent;
  return {count:validCount?count:null,attempts,complete,recoverable,knownFinal:knownFinal&&!conflicting,consistent};
}

export const observedStages = rows => summarizeCorrectionStages(rows.map(row => {
  const evidence=correctionEvidence(row);
  if(row.learningLoop?.legacyUnknown)return {...row,corrected:false,learningLoop:{...row.learningLoop,validCorrections:0,correctionAttempts:[]}};
  if(!evidence.consistent&&row.learningLoop)return {...row,corrected:false,learningLoop:{...row.learningLoop,correctionAttempts:[]}};
  if(!evidence.recoverable)return {...row,corrected:false};
  const attempts=Array.from({length:evidence.count},(_,index)=>({
    number:index+1,correct:evidence.knownFinal&&index===evidence.count-1
  }));
  return {...row,corrected:false,learningLoop:{...row.learningLoop,correctionAttempts:attempts}};
}));

export function correctionCategories(answers) {
  const counts = {'独立订正':0,'提示辅助订正':0,'查看答案后订正':0,'历史未知':0,'未完成':0,'其他已处理':0};
  const known = {independent:'独立订正',hint:'提示辅助订正',answer:'查看答案后订正'};
  for (const row of answers.filter(row=>isFormalAttempt(row)&&originalAttemptState(row)==='wrong')) {
    const loop = row.learningLoop;
    const category = !loop||loop.legacyUnknown||loop.outcome==='historical_unknown'?'历史未知':
      known[loop.outcome]||(!row.resolved?'未完成':'其他已处理');
    counts[category]++;
  }
  return Object.entries(counts);
}

export function historicalSubmissionCount(row) {
  if(!isFormalAttempt(row)||originalAttemptState(row)!=='wrong'||row.learningLoop)return null;
  const count=row.attemptCount;
  const reliable=row.initialSubmitted===true&&row.firstAttemptCorrect===false&&
    row.gaveUp===false&&!row.unanswered&&!row.invalidInput&&!row.manualCheck&&
    !row.manualDecision&&!row.manualResolved&&!row.manualResolutionAnswer&&
    Array.isArray(row.firstAnswer)&&row.firstAnswer.some(value=>String(value||'').trim())&&
    Number.isSafeInteger(count)&&count>=1;
  if(!reliable)return null;
  if(row.corrected===true&&(!row.resolved||count<2||!Array.isArray(row.finalAnswer)||!row.finalAnswer.some(value=>String(value||'').trim())))return null;
  if(row.resolved===true&&!row.corrected)return null;
  return count-1;
}

export function historicalCorrectionSubmissions(answers) {
  const result={once:0,twice:0,threePlus:0,unknown:0,unresolved:0,total:0};
  for(const row of answers) {
    if(!isFormalAttempt(row)||originalAttemptState(row)!=='wrong'||row.learningLoop)continue;
    result.total++;
    const count=historicalSubmissionCount(row);
    if(count===null){result.unknown++;continue}
    if(row.corrected===true&&row.resolved===true&&count>=1&&Array.isArray(row.finalAnswer)&&row.finalAnswer.some(value=>String(value||'').trim())){
      if(count===1)result.once++;
      else if(count===2)result.twice++;
      else result.threePlus++;
    }else if(row.resolved===false&&!row.corrected){result.unresolved++}
    else result.unknown++;
  }
  return result;
}

export function finalCorrectionCounts(answers) {
  const counts = {'一次成功':0,'二次成功':0,'三次及以上成功':0,'成功轮次未知':0,'尚未解决':0,'历史未知':0};
  for (const row of answers.filter(row=>isFormalAttempt(row)&&originalAttemptState(row)==='wrong')) {
    const evidence=correctionEvidence(row);
    const success=evidence.complete?evidence.attempts.find(attempt=>attempt.correct):null;
    const round=!row.learningLoop?.legacyUnknown&&(success?.number||(evidence.recoverable&&evidence.knownFinal?evidence.count:null));
    if(round && evidence.knownFinal) {
      counts[round===1?'一次成功':round===2?'二次成功':'三次及以上成功']++;
    } else if(evidence.knownFinal) {
      counts['成功轮次未知']++;
    } else if((evidence.complete||evidence.recoverable) && !row.resolved && !success) {
      counts['尚未解决']++;
    } else {
      counts['历史未知']++;
    }
  }
  return Object.entries(counts);
}

function correctionStageChart(stages) {
  return stages.map(stage=>{
    const pieces=[['正确',stage.correct],['错误',stage.incorrect],['历史未知',stage.unknown]];
    const description=`${stage.label} · 参与 ${stage.participants} 题 · ${pieces.map(([label,count])=>label+' '+count+' 题').join(' · ')} · 正确率 ${stage.judged?percent(stage.correct,stage.judged):'暂无数据'}`;
    return `<div class="chart-bar-row"><button type="button" ${detailAttr(description)}><span>${stage.label}</span><b>${stage.judged?percent(stage.correct,stage.judged):'暂无数据'}</b></button>
      <div class="correction-stack" role="img" aria-label="${esc(description)}">${pieces.map(([label,count],index)=>stage.participants&&count?`<span class="correction-segment series-${index}" style="width:${100*count/stage.participants}%" title="${label} ${count} 题"></span>`:'').join('')}</div>
      <p class="subtle small">参与 ${stage.participants} · 正确 ${stage.correct} · 错误 ${stage.incorrect} · 历史未知 ${stage.unknown} · 正确率分母 ${stage.judged}</p></div>`;
  }).join('')+'<p class="subtle small">阶段正确率 = 该阶段正确题数 ÷ 该阶段结果明确的题数。第三次及以上每题按该阶段是否有一次正确统计，未知不计入分母。</p>';
}

const swatch = index => `<i class="chart-swatch series-${index}" aria-hidden="true">${index+1}</i>`;
function panel(title, content, {wide=false,fold=false}={}) {
  const classes = `card viz-card ${wide?'viz-wide':''}`;
  const detail = '<p class="chart-selection subtle small" aria-live="polite"></p>';
  return fold?`<details class="${classes}"><summary>${title}</summary>${content}${detail}</details>`:
    `<section class="${classes}"><h2>${title}</h2>${content}${detail}</section>`;
}
const detailAttr = description => `data-chart-detail="${esc(description)}"`;
export function donut(entries, caption) {
  const total = sum(entries.map(([,value])=>value));
  let offset = 0;
  return `<div class="donut-layout"><svg viewBox="0 0 160 160" role="img" aria-label="${esc(caption)}，共 ${total}">
    <circle class="chart-track" cx="80" cy="80" r="59" fill="none" stroke-width="21"/>
    ${entries.map(([label,value],index)=>{
      if(!value) return '';
      const length = 100*value/total, start=offset;
      offset += length;
      return `<circle class="chart-stroke series-${index}" cx="80" cy="80" r="59" pathLength="100" fill="none" stroke-width="21" stroke-dasharray="${Math.max(0,length-(length===100?0:.7))} 100" stroke-dashoffset="${-start}" transform="rotate(-90 80 80)" ${detailAttr(label+' · '+value+' · '+percent(value,total))}><title>${label} ${value}</title></circle>`;
    }).join('')}
    <text x="80" y="80" class="chart-total">${total}</text><text x="80" y="101" class="chart-caption">${esc(caption)}</text>
  </svg><div class="chart-legend">${entries.map(([label,value],index)=>`<button type="button" ${detailAttr(label+' · '+value+'/'+total+' · '+percent(value,total))}>${swatch(index)}<span>${label}</span><b>${value} · ${percent(value,total)}</b></button>`).join('')}</div></div>`;
}

function outcomeTotal(row) {return sum(keys.map(key=>row[key]));}
function groupRate(row) {return row.unavailable?'历史数据不可用':percent(row.correct,outcomeTotal(row));}
const dayDescription = row => `${row.date} · ${row.groups} 组 · ${keys.map(key=>outcomeLabels[key]+' '+row[key]).join(' · ')} · 全组首次正确比例 ${groupRate(row)}`;
function dateChart(days, trend) {
  if(!days.length)return '<p class="subtle">这个日期范围暂无可定位到提交日的记录。</p>';
  const max = trend?100:Math.max(1,...days.map(outcomeTotal));
  const dayNumber = value => Date.parse(value+'T00:00:00Z')/86400000;
  const firstDay=dayNumber(days[0].date), lastDay=dayNumber(days.at(-1).date);
  const span=Math.max(1,lastDay-firstDay), step=Math.max(35,520/span), width=96+step*span;
  const y = value => 155-120*value/max;
  const x = row => 48+step*(dayNumber(row.date)-firstDay);
  let preceding = null;
  const marks = days.map((row,index)=>{
    const info=dayDescription(row), at=x(row);
    let mark='';
    if(trend){
      if(row.unavailable || !outcomeTotal(row)) {
        preceding=null;
        mark=`<text x="${at}" y="91" class="chart-caption">?</text>`;
      } else {
        const point=[at,y(100*row.correct/outcomeTotal(row))];
        if(preceding&&dayNumber(row.date)-preceding.day===1)mark+=`<path d="M${preceding.point.join(' ')} L${point.join(' ')}" class="chart-stroke series-0" fill="none" stroke-width="2"/>`;
        preceding={point,day:dayNumber(row.date)};
        mark+=`<circle cx="${at}" cy="${point[1]}" r="4" class="chart-fill series-0"/>`;
      }
    } else {
      let below=0;
      mark=keys.map((key,i)=>{
        const count=row[key], top=y(below+count), height=y(below)-top;
        below+=count;
        return count?`<rect class="chart-fill series-${i}" x="${at-step*.33}" y="${top}" width="${step*.66}" height="${height}"/>`:'';
      }).join('');
      mark+=`<text x="${at}" y="${y(outcomeTotal(row))-6}" class="chart-caption">${outcomeTotal(row)}</text>`;
    }
    return `<g ${detailAttr(info)}><title>${esc(info)}</title>${mark}<rect x="${at-step/2}" y="24" width="${step}" height="136" fill="transparent"/><text x="${at}" y="174" class="chart-caption">${row.date.slice(5)}</text></g>`;
  }).join('');
  const ticks = trend?[0,25,50,75,100]:[...new Set([0,...[.25,.5,.75,1].map(v=>Math.ceil(max*v))])];
  return `<div class="chart-scroll" tabindex="0" aria-label="可横向滚动的图表"><svg viewBox="0 0 ${width} 184" style="--chart-width:${Math.max(440,width*.80)}px" role="img" aria-label="${trend?'按实际提交日的全组首次正确比例':'按实际提交日的首次作答堆叠柱状图'}">
    ${ticks.map(t=>`<path d="M44 ${y(t)}H${width}" class="chart-track" stroke-dasharray="3 4"/><text x="40" y="${y(t)+4}" class="chart-tick">${t}${trend?'%':''}</text>`).join('')}${marks}</svg></div>
    ${trend?'':`<div class="stack-legend">${keys.map((key,i)=>`<span>${swatch(i)} ${outcomeLabels[key]}</span>`).join('')}</div>`}
    <details class="chart-table"><summary>按日查看数值（${days.length} 天）</summary><div class="chart-scroll" tabindex="0" aria-label="按日统计明细"><table><thead><tr><th>提交日</th><th>组数</th><th>题量</th>${keys.map(k=>`<th>${outcomeLabels[k]}</th>`).join('')}<th>全组首次正确比例</th><th>已判分题正确率</th></tr></thead><tbody>${days.map(d=>`<tr><th scope="row">${d.date}</th><td>${d.groups}</td><td>${outcomeTotal(d)}</td>${keys.map(k=>`<td>${d[k]}</td>`).join('')}<td>${groupRate(d)}</td><td>${percent(d.correct,d.correct+d.wrong)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function heatmap(checkins, today) {
  const byDate=new Map(checkins.map(row=>[row.date,row]));
  const cells=Array.from({length:84},(_,index)=>{
    const date=dateOffset(today,index-83),row=byDate.get(date);
    const info=date+' · '+(row?`已打卡 · ${Number.isFinite(row.totalQuestions)?row.totalQuestions+' 题':'历史题量未知'}`:'无打卡记录');
    return `<button type="button" class="${row?'checked':''}" ${detailAttr(info)} aria-label="${info}">${row?'✓':'·'}</button>`;
  }).join('');
  return `<p class="subtle small">截至 ${today} 的最近 84 天 · ✓ 表示有实际打卡记录</p><div class="chart-scroll heat-scroll" tabindex="0" aria-label="实际打卡日历"><div class="heatmap">${cells}</div></div>`;
}

// Display-only month groups use the same submitted-day outcomes as the existing charts.
export function historyMonths(days, checkins, today) {
  const dates = new Map(days.map(day => [day.date, day]));
  const checked = new Set(checkins.map(row => row.date).filter(date => datePattern.test(date)));
  for (const date of checked) if (!dates.has(date)) dates.set(date, {date, groups:0, ...countOutcomes()});
  const months = new Map();
  for (const row of [...dates.values()].sort((a,b) => b.date.localeCompare(a.date))) {
    const month = row.date.slice(0,7);
    if (!months.has(month)) months.set(month, {month, days:[], checkins:0, total:0, correct:0, judged:0, unknown:0});
    const group = months.get(month); group.days.push(row); group.checkins += checked.has(row.date) ? 1 : 0;
    group.total += outcomeTotal(row); group.correct += row.correct; group.judged += row.correct + row.wrong; group.unknown += row.unavailable;
  }
  const result = [...months.values()];
  const current = today.slice(0,7), opened = months.has(current) ? current : result[0]?.month;
  return result.map(group => ({...group, open:group.month === opened}));
}
function historyMonthList(days, checkins, today) {
  const months = historyMonths(days, checkins, today);
  if (!months.length) return '<p class="subtle">暂无学习记录。</p>';
  return `<p class="subtle small">按实际提交日和打卡日分组；题数为已提交任务题量，首次正确率仅统计首次明确判对或判错的题，历史未知单列。</p>${months.map(m => `<details class="history-month" data-history-month="${esc(m.month)}" ${m.open?'open':''}><summary><b>${esc(m.month)}</b><span>打卡 ${m.checkins} 天 · 已提交 ${m.total} 题 · 首次已判分正确率 ${percent(m.correct,m.judged)}${m.unknown?` · 历史未知 ${m.unknown} 题`:''}</span></summary><div class="history-days">${m.days.map(d => `<details class="history-day" data-history-date="${esc(d.date)}"><summary>${esc(d.date)} · ${d.groups} 组 · ${outcomeTotal(d)} 题${checkins.some(c=>c.date===d.date)?' · 已打卡':''}</summary><p>${keys.map(key=>outcomeLabels[key]+' '+d[key]).join(' · ')}</p><p>全组首次正确比例 ${groupRate(d)} · 首次已判分正确率 ${percent(d.correct,d.correct+d.wrong)}</p></details>`).join('')}</div></details>`).join('')}`;
}

const progressBars = (rows, label) => rows.map(([name,count,total,note])=>`<div class="chart-bar-row">
  <button type="button" ${detailAttr(`${name} · ${label} ${count}/${total} · ${percent(count,total)}${note?' · '+note:''}`)}><span>${esc(name)}</span><b>${count}/${total} · ${percent(count,total)}</b></button>
  ${total?`<div class="chart-bar" aria-hidden="true"><i style="width:${100*count/total}%"></i></div>`:''}${note?`<p class="subtle small">${esc(note)}</p>`:''}</div>`).join('');

export function renderAnalytics(panels,{tasks,answers,checkins,coverage,stats,labels,today,zone,openPoint}) {
  const data=dashboardData(tasks,answers), total=outcomeTotal(data.total), correct=data.total.correct, judged=correct+data.total.wrong;
  const metric=(label,value,sub)=>`<div class="metric">${label}<b>${value}</b><small>${sub}</small></div>`;
  const undated=data.undated?`<p class="subtle small">另有 ${data.undated} 题缺少实际提交日期，已纳入总览。</p>`:'';
  function datePanel(title,trend) {
    return panel(title,`<p class="subtle small">按实际提交日合并任务组。全组比例的分母为各组实际题量。</p>
      <label class="period">统计范围 <select data-period>${[[7,'最近 7 天'],[14,'最近 14 天'],[30,'最近 30 天'],[0,'全部记录']].map(([n,label])=>`<option value="${n}">${label}</option>`).join('')}</select></label><div data-date-chart>${dateChart(data.days.filter(d=>d.date>=dateOffset(today,-6)&&d.date<=today),trend)}</div>${undated}`,{wide:!trend});
  }
  panels.overview.innerHTML=`<div class="home-grid">${metric('全组首次正确比例',groupRate(data.total),`${correct}/${total} 题`)}${metric('已判分题正确率',percent(correct,judged),`${correct}/${judged} 题`)}${metric('累计正式作答',coverage.attempts+' 次','题库内正式作答题次')}</div><div class="analytics">${panel('首次作答分布',donut(keys.map(key=>[outcomeLabels[key],data.total[key]]),'已提交题次'))}${datePanel('全组首次正确比例趋势',true)}</div><p class="subtle small">全组比例以实际题量为分母，首答状态未知时显示历史数据不可用。已判分题正确率仅包含首次判定正确与错误的题，未知状态不计入分母。</p>`;
  panels.history.innerHTML=`<section class="card history-records"><h2>学习记录</h2>${historyMonthList(data.days,checkins,today)}</section><div class="analytics">${datePanel('每日训练结果',false)}${panel('学习日历 · 最近 12 周',heatmap(checkins,today),{wide:true,fold:true})}</div>`;
  const rows=new Map(coverage.rows.map(row=>[row.knowledgePoint,row]));
  const points=chapters.flatMap(([,ids])=>ids).map(id=>{
    const s=summarizeKnowledge(stats.get(id)||{knowledgePoint:id});
    const records=answers.filter(row=>isFormalAttempt(row)&&zone.get(row.questionId)?.knowledgePoint===id);
    const states=records.map(originalAttemptState), correct=states.filter(state=>state==='correct').length, wrong=states.filter(state=>state==='wrong').length;
    return {id,s,records,correct,judged:correct+wrong,unknown:states.filter(state=>state==='unavailable').length};
  });
  const pointMap=new Map(points.map(point=>[point.id,point]));
  panels.knowledge.innerHTML=`<div class="analytics">${panel('知识点学习证据矩阵',`<p class="subtle small">学习证据与首次正确率分开显示。选择知识点查看库存、作答和订正记录。</p>${chapters.map(([name,ids])=>`<h3>${name}</h3><div class="knowledge-matrix">${ids.map(id=>{
    const p=pointMap.get(id), status=!rows.get(id)?.total?'暂无题库记录':p.unknown===p.records.length&&p.unknown?'历史证据未知':!p.s.attempts&&!p.records.length?'尚未学习':labels[p.s.state];
    return `<button type="button" class="state ${p.s.state}" data-point="${esc(id)}">${esc(knowledgePointName(id))}<small>${status}</small></button>`;
  }).join('')}</div>`).join('')}<section class="answer-key" data-point-detail hidden tabindex="-1"></section>`,{wide:true})}
  ${panel('薄弱知识点 · 首次正确率',progressBars(points.filter(p=>['weak','priority_weak'].includes(p.s.state)).sort((a,b)=>(a.judged?a.correct/a.judged:Infinity)-(b.judged?b.correct/b.judged:Infinity)).map(p=>[knowledgePointName(p.id),p.correct,p.judged,`${labels[p.s.state]} · 有效判分样本 ${p.judged}`]),'首次正确')||'<p class="subtle">暂无符合现有薄弱判断规则的知识点。</p>',{wide:true,fold:true})}</div>`;
  const chaptersCoverage=chapters.map(([name,ids])=>[name,sum(ids.map(id=>rows.get(id)?.done||0)),sum(ids.map(id=>rows.get(id)?.total||0))]);
  panels.coverage.innerHTML=`<div class="analytics">${panel('全题库覆盖',donut([['已刷',coverage.done],['未刷',coverage.remaining]],'正式题库'))}${panel('当前学习范围覆盖',donut([['已刷',coverage.scopedDone],['未刷',coverage.scopedRemaining]],'范围库存'))}${panel('各章节覆盖',progressBars(chaptersCoverage.map(([name,done,total])=>[name,done,total,`未刷 ${total-done} 道`]),'已刷'),{wide:true,fold:true})}</div>`;
  const correction=correctionCategories(answers), stages=observedStages(answers);
  const history=historicalCorrectionSubmissions(answers);
  const finalCounts=finalCorrectionCounts(answers), finalTotal=sum(finalCounts.map(([,count])=>count));
  const solved=sum(finalCounts.slice(0,4).map(([,count])=>count));
  const firstWrong=answers.filter(row=>isFormalAttempt(row)&&originalAttemptState(row)==='wrong');
  const sources={direct:0,recovered:0,finalOnly:0,unknown:0};
  for(const row of firstWrong){const e=correctionEvidence(row);if(e.complete&&!row.learningLoop?.legacyUnknown)sources.direct++;else if(e.recoverable)sources.recovered++;else if(e.knownFinal)sources.finalOnly++;else sources.unknown++}
  panels.correction.innerHTML=`<div class="analytics">${panel('订正次数分析',correctionStageChart(stages),{wide:true})}
    ${panel('首次错题最终处理结果',donut(finalCounts,'首次错题').replaceAll('无有效数据','暂无数据')+`<p class="subtle small">累计最终订正率 ${finalTotal?percent(solved,finalTotal):'暂无数据'}（${solved}/${finalTotal}）。分母为首次错题总数，包含尚未解决和历史未知。</p><p class="subtle small">样本来源：逐轮记录 ${sources.direct} · 历史可确定 ${sources.recovered} · 仅最终结果 ${sources.finalOnly} · 历史未知 ${sources.unknown}。历史可确定阶段按有效次数和结束状态统计，不推测答案、时间或提示。</p>`)}
    ${panel('错题订正质量',donut(correction,'首次错题').replaceAll('无有效数据','暂无数据')+'<p class="subtle small">每道首次错题计入一个证据类别。历史证据缺失时归入历史未知。</p>')}
    ${panel('历史订正提交次数',`<p class="subtle small">历史首次错误题目中，按旧版可确认的提交计数和最终成功记录统计。提交次数包含可能无法判定的输入，不等同于有效订正次数。</p><div class="home-grid"><div class="metric">一次提交后成功<b>${history.once} 题</b></div><div class="metric">二次提交后成功<b>${history.twice} 题</b></div><div class="metric">三次及以上提交后成功<b>${history.threePlus} 题</b></div></div><p>历史首次错题 ${history.total} 题 · 已解决且次数可确定 ${history.once+history.twice+history.threePlus} 题 · 尚未解决 ${history.unresolved} 题 · 次数或状态未知 ${history.unknown} 题</p><p class="subtle small">仅统计首次提交已记录、首次答案非空、未标记放弃且无人工确认或新版订正记录的历史题。其余计数语义不明的记录单列。历史提示及自主情况不作推断；此处不改变上方有效订正阶段统计。</p>`,{wide:true})}</div>`;
  for (const [key,container] of Object.entries(panels)) {
    container.addEventListener('click',event=>{
      const hit=event.target.closest('[data-chart-detail]');
      if(hit)hit.closest('.viz-card').querySelector('.chart-selection').textContent=hit.dataset.chartDetail;
      const point=event.target.closest('[data-point]');
      if(!point)return;
      const p=pointMap.get(point.dataset.point);
      openPoint(container.querySelector('[data-point-detail]'),p,rows.get(p.id));
    });
    container.addEventListener('change',event=>{
      const select=event.target.closest('[data-period]');
      if(!select)return;
      const n=Number(select.value),days=n?data.days.filter(d=>d.date>=dateOffset(today,1-n)&&d.date<=today):data.days;
      const card=select.closest('.viz-card');
      card.querySelector('[data-date-chart]').innerHTML=dateChart(days,key==='overview');
      card.querySelector('.chart-selection').textContent='';
    });
  }
}

import {openDB,all,dataSafetyStatus,DB_VERSION,importQuestions} from './db.js';import {summarizeKnowledge,summarizeTaskOutcomes,originalAttemptState,inputEvidenceCounts} from './statistics.js';import {exportBackup,importBackup,validateBackup,readRestoreSnapshot,rollbackRestoreSnapshot} from './backup.js';import {initPwaUpdates,showUpdateSuccess} from './updateManager.js';
import {ALL_KNOWLEDGE_POINTS,knowledgePointName} from './knowledgePoints.js';
import {enabledPoints,saveLearningScope,getQuestionTypeMix,saveQuestionTypeMix,questionTrainingType} from './questionEngine.js';
import {calculateCoverage} from './coverage.js';
import {formatMath,questionText} from './formatMath.js';
import {summarizeLoop,transferEvidence,transferCandidates} from './learningLoop.js';
import {isFormalAttempt} from './coverage.js';
import {today} from './questionEngine.js';
import {navigation,themeControl,scopeFields,bindScope} from './ui.js';
import {renderAnalytics,outcomeLabels,observedStages,percent} from './dashboardCharts.js';
import {renderRepeatedErrors} from './repeatedErrors.js';

const tabs=[['overview','学习总览'],['history','历史任务'],['knowledge','知识点分析'],['coverage','题库覆盖'],['correction','订正分析'],['system','系统管理']];
let activeTab='overview';

const app=document.querySelector('#app'),config=globalThis.MATH_PWA_VERSION||{appVersion:'dev',questionBankVersion:'dev'},points=ALL_KNOWLEDGE_POINTS,labels={insufficient_data:'样本不足',mastered:'已掌握',mostly_mastered:'基本掌握',weak:'需要加强',priority_weak:'重点加强'};
globalThis.addEventListener('learning-data-stale',()=>{
  protectUpdate('学习数据已发生变化，请重新载入。');
  if(document.querySelector('#learning-data-stale'))return;
  const notice=document.createElement('section');
  notice.id='learning-data-stale';notice.className='confirm-overlay';notice.setAttribute('role','alert');
  notice.innerHTML='<div class="confirm-panel"><h2>学习数据已恢复或变更</h2><p>当前页面不能继续保存旧数据，请重新载入。</p><button type="button">重新载入</button></div>';
  notice.querySelector('button').onclick=()=>location.reload();document.body.append(notice);
});
let updateReason='正在读取家长模式数据。',refreshPwaUpdates;
function protectUpdate(reason){updateReason=reason;refreshPwaUpdates?.()}
const attempts=s=>(s.last20Attempts?.length?s.last20Attempts:(s.recentAttempts||[]).map(x=>typeof x==='boolean'?x:x.firstCorrect)).slice(-20),chart=s=>{const a=attempts(s),accuracy=Math.round(s.recentAccuracy||0);return `<div class="chart"><div class="chart-head"><span>最近正确率</span><b>${s.attempts?`${accuracy}%`:'—'}</b></div><div class="accuracy-track"><i style="width:${accuracy}%"></i></div><div class="chart-head small"><span>最近 ${a.length||0} 次首次作答</span><span>绿=正确 · 红=错误</span></div>${a.length?`<div class="attempt-dots">${a.map(v=>`<i class="${v?'correct':'wrong'}"></i>`).join('')}</div>`:'<div class="chart-empty">尚无作答数据</div>'}</div>`};
const backupText=time=>{if(!time)return '尚未完整备份';const days=Math.floor((Date.now()-new Date(time))/86400000);return `${new Date(time).toLocaleString('zh-CN')}${days>7?` · 已 ${days} 天未备份，建议导出完整备份。`:''}`};
function download(data,{rescue=false}={}){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=`math-learning-${rescue?'unverified-rescue':'backup'}-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function render(){protectUpdate('正在读取家长模式数据。');
  const [stats,enabled,safety,bank,recovery,answers,history,tasks,typeMix,checkins,wrongQuestions]=await Promise.all([
    all('knowledgeStats'),enabledPoints(),dataSafetyStatus(),all('questions'),
    readRestoreSnapshot().then(snapshot=>({snapshot,available:true}),()=>({snapshot:null,available:false})),
    all('answers'),all('questionHistory'),all('dailyTasks'),getQuestionTypeMix(),all('checkins'),all('wrongQuestions')
  ]);
  const inputEvidence=inputEvidenceCounts(answers,bank),map=new Map(stats.map(s=>[s.knowledgePoint,{...s,inputEvidenceCount:inputEvidence.get(s.knowledgePoint)||0}])),state=safety.migration?.ok===false?'迁移异常：请停止操作并保留备份':'正常';app.className='workspace parent-workspace';
  app.innerHTML=`${navigation('parent')}<div class="shell">${themeControl()}
  <header><p class="eyebrow">家长模式</p><h1 class="title">学习分析</h1></header>
  <div class="dashboard-tabs" role="tablist" aria-label="学习分析模块">${tabs.map(([key,label])=>`<button type="button" role="tab" id="tab-${key}" aria-controls="panel-${key}">${label}</button>`).join('')}</div>
  ${tabs.map(([key])=>`<section id="panel-${key}" role="tabpanel" aria-labelledby="tab-${key}"><div data-analytics="${key}"></div></section>`).join('')}
  <div class="actions"><button class="secondary" id="back">返回练习</button></div></div>`;
  function activate(key,focus=false){
    activeTab=key;
    for(const [name] of tabs){
      const button=app.querySelector('#tab-'+name),selected=name===key;
      button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
      app.querySelector('#panel-'+name).hidden=!selected;
      if(selected&&focus)button.focus();
    }
  }
  for(const [index,[key]] of tabs.entries()){
    const button=app.querySelector('#tab-'+key);
    button.onclick=()=>activate(key);
    button.onkeydown=event=>{
      const target={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(target===undefined)return;
      event.preventDefault();activate(tabs[target][0],true);
    };
  }
  activate(activeTab);
  const system=app.querySelector('#panel-system');
  system.insertAdjacentHTML('beforeend',`<section class="answer-key parent-card"><b>更新安全状态</b><div class="small">应用版本：v${config.appVersion}<br>题库版本：${safety.questionBankVersion||config.questionBankVersion}<br>数据库版本：DB${DB_VERSION}<br>缓存版本：${esc(config.cacheVersion)}<br>最近完整备份：${backupText(safety.lastBackupAt)}<br>数据状态：${state}<br>学习记录：答题 ${safety.counts.answers||0} · 打卡 ${safety.counts.checkins||0} · 错题 ${safety.counts.wrongQuestions||0} · 任务 ${safety.counts.dailyTasks||0}</div><div class="actions"><button id="export">导出完整备份</button><button class="secondary" id="restore">导入备份（完整恢复）</button><input id="backup-file" type="file" accept="application/json" hidden></div>${recovery.snapshot?'<div class="actions"><button class="secondary" id="export-point">导出恢复前快照</button><button class="secondary" id="restore-point">回退到恢复前快照</button></div>':recovery.available?'':'<p class="small" role="status">暂时无法读取本机恢复前快照。</p>'}</section><details class="answer-key parent-disclosure" id="scope-disclosure"><summary>当前学习范围</summary><div class="answer-area">${scopeFields(enabled)}</div><div class="actions"><p id="parent-scope-status" class="subtle" role="status"></p><button id="save">保存学习范围</button></div></details>`);
  app.querySelector('#panel-knowledge').insertAdjacentHTML('beforeend',`<details class="card parent-disclosure"><summary>最近作答记录与正确率</summary><p class="subtle">按最近 20 次首次有效作答显示；实心为正确，空心为错误。</p><div class="parent-stats">${points.map(k=>{const s=summarizeKnowledge(map.get(k)||{knowledgePoint:k});return `<article class="answer-key parent-card"><div class="parent-title"><b>${esc(knowledgePointName(k))}</b><span class="state ${s.state}">${labels[s.state]}</span></div>${chart(s)}<div class="small">总作答次数：${s.attempts} · 连续错误：${s.consecutiveWrong}</div></article>`}).join('')}</div></details>`);
  const pending=answers.filter(row=>row.manualCheck&&row.firstAttemptCorrect===null&&!row.unanswered);
  const loopPanel=document.createElement('details');loopPanel.className='answer-key parent-disclosure';
  const byLoopId=new Map(bank.map(q=>[q.id,q]));
  const loopLines=[['全部题目',answers],['选择题',answers.filter(r=>questionTrainingType(byLoopId.get(r.questionId)||{})==='choice')],['输入型',answers.filter(r=>questionTrainingType(byLoopId.get(r.questionId)||{})!=='choice')]].map(([label,rows])=>{const s=summarizeLoop(rows),rate=(n,d)=>d?`${(100*n/d).toFixed(1)}%（${n}/${d}）`:'暂无数据';return `<p>${label}：首次正确 ${s.firstCorrect} · 首次错题 ${s.total} · 无提示订正 ${s.independent} · 提示后订正 ${s.hint} · 查看答案后订正 ${s.answer} · 历史未知 ${s.unknown} · 待订正 ${s.pending} · 未看答案解决率 ${rate(s.firstCorrect+s.noAnswer,s.judged)} · 首次错题未看答案纠正率 ${rate(s.noAnswer,s.total)}</p>`}).join('');
  const correctionRates=rows=>observedStages(rows).map(x=>`${x.label}：参与 ${x.participants} 题 · 正确 ${x.correct} 题 · 正确率 ${x.rate===null?'暂无可判定记录':`${(100*x.rate).toFixed(1)}%（${x.correct}/${x.judged}）`}${x.unknown?` · 历史判定未知 ${x.unknown} 题`:''}`).join('；');
  const transferRows=answers.filter(r=>r.initialOutcome==='wrong'||(!r.initialOutcome&&r.firstAttemptCorrect===false)),transferCount=transferRows.filter(r=>transferEvidence(r,answers,bank)).length,transferAvailable=transferRows.filter(r=>!transferEvidence(r,answers,bank)&&transferCandidates(r,bank,enabled).length).length;
  loopPanel.innerHTML=`<summary>订正过程统计</summary><p>未看答案解决率的分母为首次已判分题数；首次错题纠正率的分母为首次判错题数。历史未知记录不推断为自主完成。</p>${loopLines}<p>累计订正：${correctionRates(answers)}</p><p>各阶段按参与题数统计；正确率分母为该阶段可确定对错的题数，历史未知单列。</p><p>后续迁移证据：${transferCount}/${transferRows.length} 道首次错题有后续不同题目的输入型首答正确记录；另有 ${transferAvailable} 道在已启用范围有相近难度候选题，等待自然训练验证。证据不足时不判断掌握。</p>`;app.querySelector('#panel-correction').append(loopPanel);
  if(pending.length){const panel=document.createElement('section');panel.className='answer-key parent-card';const byId=new Map(bank.map(question=>[question.id,question]));panel.innerHTML=`<h2>待人工确认</h2><p>以下答案暂不计入正确率或错题统计，可在学习记录中打开对应任务处理。 <a href="./#learning-records">打开学习记录</a></p><ul>${pending.map(row=>`<li>${esc(row.date)} · ${esc(knowledgePointName(byId.get(row.questionId)?.knowledgePoint||''))} · ${formatMath(questionText(byId.get(row.questionId)))}</li>`).join('')}</ul>`;system.append(panel)}
  const coverage=calculateCoverage({questions:bank,answers,history,tasks,enabled,stats});
  const mixPanel=document.createElement('section');mixPanel.className='answer-key parent-card';
  const scoped=bank.filter(q=>enabled.includes(q.knowledgePoint));
  const choiceStock=scoped.filter(q=>questionTrainingType(q)==='choice').length;
  mixPanel.innerHTML=`<h2>每日题型目标</h2><p>每日固定 12 题；选择题与基础输入型兼容分类。比例是目标，库存或复习规则不足时自动补位，已生成任务不变。</p><label>选择题目标 <input id="choice-target" type="number" min="0" max="12" step="1" value="${typeMix.choice}"></label> <span id="input-target"></span><p>当前范围库存：选择题 ${choiceStock} 道 · 输入型 ${scoped.length-choiceStock} 道</p><div class="actions"><button id="save-mix">保存题型目标</button><button id="reset-mix" class="secondary">恢复默认</button></div><p id="mix-status" role="status"></p>`;
  system.append(mixPanel);
  const choiceTarget=mixPanel.querySelector('#choice-target'),mixStatus=mixPanel.querySelector('#mix-status');
  const showMix=()=>{const n=Number(choiceTarget.value),valid=choiceTarget.value!==''&&Number.isInteger(n)&&n>=0&&n<=12;mixPanel.querySelector('#input-target').textContent=valid?`输入型目标 ${12-n} 道`: '请输入 0 至 12 的整数';mixPanel.querySelector('#save-mix').disabled=!valid;if(valid)mixStatus.textContent=choiceStock<n||scoped.length-choiceStock<12-n?'当前库存不足目标，实际选题将按规则补位。':''};
  choiceTarget.oninput=showMix;mixPanel.querySelector('#reset-mix').onclick=()=>{choiceTarget.value='2';showMix()};
  mixPanel.querySelector('#save-mix').onclick=async()=>{await saveQuestionTypeMix({choice:Number(choiceTarget.value)});mixStatus.textContent='已保存，仅影响尚未生成的任务。'};showMix();
  const taskPanel=document.createElement('details');taskPanel.className='answer-key parent-disclosure';
  const taskRows=tasks.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(task=>{const s=summarizeTaskOutcomes(task,answers),rate=(n,empty)=>n===null?empty:`${(n*100).toFixed(1)}%`;return `<details><summary>${esc(task.date)} · ${s.submitted?'已提交':'未提交'} · ${s.processing} · ${s.total} 题</summary>${s.submitted?`<p><a href="./#task=${encodeURIComponent(task.date)}">查看逐题结果</a></p>`:''}<p>全组首答正确比例 ${rate(s.firstGroupRate,'历史数据不可用')}（${s.correct}/${s.total}） · 已判分题正确率 ${rate(s.judgedAccuracy,'暂无有效判分')}</p><p>首次正确 ${s.correct} · 首次错误 ${s.wrong} · 未作答 ${s.unanswered} · 无效输入 ${s.invalid} · 系统待人工确认 ${s.manual}${s.unavailable?` · 历史数据不可用 ${s.unavailable}`:''}</p><p>订正过程：${correctionRates(answers.filter(r=>r.date===task.date))}</p><p>当前待订正 ${s.pendingCorrection} · 当前待人工确认 ${s.pendingManual} · 当前有效判定正确 ${s.effectiveCorrect}、错误 ${s.effectiveWrong}</p></details>`}).join('');
  taskPanel.innerHTML=`<summary>任务首次作答统计</summary><p>首次状态保留原始事实；家长确认后的当前有效判定另列。</p>${taskRows||'<p>暂无任务记录。</p>'}`;app.querySelector('#panel-history').append(taskPanel);
  const typePanel=document.createElement('section');typePanel.className='answer-key parent-card';
  const byQuestion=new Map(bank.map(q=>[q.id,q]));
  const typeRows=['choice','input'].map(type=>{const pool=bank.filter(q=>questionTrainingType(q)===type),ids=new Set(pool.map(q=>q.id)),records=answers.filter(r=>ids.has(r.questionId)&&isFormalAttempt(r)),done=new Set(records.map(r=>r.questionId)),states=records.map(originalAttemptState),correct=states.filter(x=>x==='correct').length,wrong=states.filter(x=>x==='wrong').length,manual=records.filter(r=>r.manualCheck&&r.firstAttemptCorrect===null&&!r.manualResolved).length;return `<p>${type==='choice'?'选择题':'基础输入型'}：总计 ${pool.length} · 已刷 ${done.size} · 未刷 ${pool.length-done.size} · 已判分正确率 ${correct+wrong?`${(100*correct/(correct+wrong)).toFixed(1)}%`:'暂无有效判分'} · 当前待人工确认 ${manual}</p>`}).join('');
  typePanel.innerHTML=`<h2>按题型统计</h2>${typeRows}`;app.querySelector('#panel-overview').append(typePanel);
  // Include empty points so parents can see why a scope cannot supply a task.
  const represented=new Set(coverage.rows.map(row=>row.knowledgePoint));
  for(const point of points)if(!represented.has(point))coverage.rows.push({knowledgePoint:point,total:0,done:0,remaining:0,rate:0,unseen:[],attempts:0,lastDate:null,enabled:enabled.includes(point),stat:map.get(point)});
  const pct=(n,total)=>total?`${(n*100).toFixed(1)}%`:'无有效数据';
  const panel=document.createElement('details');panel.className='answer-key parent-disclosure';
  panel.innerHTML=`<summary>题库覆盖情况</summary><p>全部 ${coverage.total} 题 · 已安排 ${coverage.scheduled} · 已刷 ${coverage.done} · 未刷 ${coverage.remaining}</p><div class="accuracy-track"><i style="width:${100*coverage.rate}%"></i></div><p>覆盖率 ${pct(coverage.rate,coverage.total)} · 正式作答 ${coverage.attempts} 次 · 重复作答 ${coverage.repeats} 次（${pct(coverage.repeatRate,coverage.attempts)}）</p><p>当前学习范围：${coverage.scopedTotal} 题 · 已刷 ${coverage.scopedDone} · 未刷 ${coverage.scopedRemaining} · 覆盖率 ${pct(coverage.scopedRate,coverage.scopedTotal)}</p><label>筛选 <select id="coverage-filter"><option value="all">全部知识点</option><option value="enabled">当前学习范围</option><option value="remaining">存在未刷题目</option><option value="complete">首轮覆盖完成</option></select></label> <label>排序 <select id="coverage-sort"><option value="remaining">未刷题数</option><option value="rate">覆盖率从低到高</option><option value="original">知识点原有顺序</option></select></label><div id="coverage-rows"></div>`;
  app.querySelector('#panel-coverage').append(panel);
  const rows=panel.querySelector('#coverage-rows');
  function renderCoverage(){const filter=panel.querySelector('#coverage-filter').value,sort=panel.querySelector('#coverage-sort').value;
    let list=coverage.rows.filter(r=>filter==='all'||filter==='enabled'&&r.enabled||filter==='remaining'&&r.remaining>0||filter==='complete'&&r.total>0&&r.remaining===0);
    if(sort==='remaining')list.sort((a,b)=>b.remaining-a.remaining);else if(sort==='rate')list.sort((a,b)=>a.rate-b.rate);
    rows.innerHTML=list.map(r=>{const records=answers.filter(a=>isFormalAttempt(a)&&byQuestion.get(a.questionId)?.knowledgePoint===r.knowledgePoint),states=records.map(originalAttemptState),correct=states.filter(s=>s==='correct').length,wrong=states.filter(s=>s==='wrong').length,pending=records.filter(a=>a.manualCheck&&a.firstAttemptCorrect===null&&!a.manualResolved).length;return `<details><summary>${esc(knowledgePointName(r.knowledgePoint))} · 已刷 ${r.done}/${r.total} · 未刷 ${r.remaining} · ${pct(r.rate,r.total)}</summary><div class="accuracy-track"><i style="width:${100*r.rate}%"></i></div><p>库存 ${r.total} 题 · ${r.total>=12?'可单独提供 12 道不同题目':'不足 12 道，不能单独组成每日任务'}</p><p>首次已判分正确率 ${correct+wrong?`${(100*correct/(correct+wrong)).toFixed(1)}%`:'暂无有效判分'} · 当前待人工确认 ${pending}</p><p>正式作答 ${r.attempts} 次 · 最近 ${esc(r.lastDate||'—')} · ${r.enabled?'已启用':'未启用'} · ${esc(labels[summarizeKnowledge(r.stat||{knowledgePoint:r.knowledgePoint}).state])}</p>${r.unseen.length?`<ul>${r.unseen.map(q=>`<li>${esc(q.id)} · ${formatMath(questionText(q))} · ${esc(q.subKnowledgePoint||'—')} · 难度 ${esc(q.difficulty||'—')}${q.scheduled?' · 已安排待作答':''}</li>`).join('')}</ul>`:'<p>暂无未刷题目</p>'}</details>`}).join('')||'<p>没有符合条件的知识点。</p>';
  }
  panel.querySelector('#coverage-filter').onchange=renderCoverage;panel.querySelector('#coverage-sort').onchange=renderCoverage;renderCoverage();
  const panels=Object.fromEntries(tabs.filter(([key])=>key!=='system').map(([key])=>[key,app.querySelector('[data-analytics='+key+']')]));
  renderAnalytics(panels,{tasks,answers,checkins,coverage,stats:map,labels,today:today(),zone:byQuestion,
    openPoint:(detail,p,row)=>{
      const name=knowledgePointName(p.id);
      detail.hidden=false;
      detail.innerHTML=`<h3>${esc(name)}</h3>
        <p>库存 ${row?.total??0} · 已刷 ${row?.done??0} · 未刷 ${row?.remaining??0} · ${labels[p.s.state]}</p>
        <p>首次已判分正确率 ${percent(p.correct,p.judged)} · 有效样本 ${p.judged} · 历史未知 ${p.unknown}</p>
        ${p.records.length?`<details><summary>逐题作答与订正时间（${p.records.length} 条）</summary><ul>${p.records.slice().reverse().map(r=>`<li><a href="./#task=${encodeURIComponent(r.date||'')}">${esc(r.date)} · ${esc(r.questionId)}</a> · ${outcomeLabels[originalAttemptState(r)]} · ${r.learningLoop?.validCorrections??'未知'} 次有效订正<br>${formatMath(questionText(byQuestion.get(r.questionId)))}${r.learningLoop?.correctionAttempts?.length?`<ul>${r.learningLoop.correctionAttempts.map(attempt=>`<li>第 ${attempt.number} 轮 · ${attempt.correct===true?'正确':attempt.correct===false?'错误':'未知'} · ${attempt.at?esc(new Date(attempt.at).toLocaleString('zh-CN')):'时间未知'}</li>`).join('')}</ul>`:''}</li>`).join('')}</ul></details>`:'<p>暂无正式作答记录。</p>'}`;
      detail.focus();
      detail.scrollIntoView({block:'nearest'});
    }
  });
  renderRepeatedErrors(app.querySelector('#panel-correction'),{answers,tasks,bank,wrongQuestions,today:today()});
  if(safety.migration?.ok!==false)await showUpdateSuccess();
  const fileInput=document.querySelector('#backup-file');
  const status=document.querySelector('#parent-scope-status');
  const saveButton=document.querySelector('#save');
  const {selected,refresh:refreshScope}=bindScope(
    app.querySelector('#scope-disclosure'),bank,status,saveButton,
    ()=>protectUpdate('请先保存学习范围，或返回练习。')
  );
  saveButton.onclick=async()=>{
    saveButton.disabled=true;
    protectUpdate('正在保存学习范围。');
    try{
      await saveLearningScope(selected());
      refreshScope();
      status.textContent+='。已保存，用于尚未生成的每日任务。';
      protectUpdate('');
    }catch(error){
      refreshScope();
      status.textContent+=`。${error.message}`;
      protectUpdate('请先完成学习范围设置，或返回练习。');
    }
  };
  document.querySelector('#export').onclick=async()=>{
    protectUpdate('正在导出备份。');
    try{download(await exportBackup());await render()}
    catch(error){if(error.rescueBackup){download(error.rescueBackup,{rescue:true});alert(`完整备份未通过校验：${error.message}\n已下载未经验证的原始抢救副本，请妥善保存。`)}else alert(`备份导出失败：${error.message}`);protectUpdate('')}
  };
  document.querySelector('#restore').onclick=()=>fileInput.click();
  fileInput.onchange=async event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    protectUpdate('正在检查备份，请先完成或取消恢复。');
    try{
      const data=JSON.parse(await file.text());
      renderPreview(validateBackup(data),()=>importBackup(data),'恢复备份');
    }catch(error){
      alert(`备份导入失败：${error.message}`);
      event.target.value='';
      protectUpdate('');
    }
  };
  if(recovery.snapshot){
    const {restoreSnapshotId,...data}=recovery.snapshot;
    document.querySelector('#export-point').onclick=()=>download(data);
    document.querySelector('#restore-point').onclick=()=>renderPreview({
      ...data,stats:Object.fromEntries(Object.entries(data.stores).map(([name,rows])=>[name,rows.length]))
    },()=>rollbackRestoreSnapshot(recovery.snapshot),'回退到本机快照');
  }
  document.querySelector('#back').onclick=()=>location.href='./';
  protectUpdate('');
}
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function renderPreview(meta,restore,label){
  protectUpdate('请先完成或取消恢复。');
  const list=Object.entries(meta.stats).map(([store,count])=>`${esc(store)}：${count}`).join('<br>');
  app.innerHTML=`<div class="shell"><section class="card result"><h1 class="title">确认${esc(label)}</h1><p class="subtle">恢复将完整替换本机学习记录。请先保存并关闭其他数学打卡练习页。覆盖前会保存并核验独立快照，供回退使用。</p><div class="answer-key"><p><b>备份时间：</b>${esc(new Date(meta.createdAt).toLocaleString('zh-CN'))}</p><p><b>应用版本：</b>${esc(meta.appVersion)}</p><p><b>备份格式版本：</b>${meta.backupVersion}</p><br><b>包含记录数：</b><br>${list}</div><div class="actions"><button id="confirm-restore" class="warning">确认${esc(label)}</button><button id="cancel-restore" class="secondary">取消</button></div></section></div>`;
  const confirm=document.querySelector('#confirm-restore'),cancel=document.querySelector('#cancel-restore');
  cancel.onclick=render;
  confirm.onclick=async()=>{
    confirm.disabled=true;cancel.disabled=true;confirm.textContent='恢复中…';
    protectUpdate('正在恢复学习记录，请等待核验完成。');
    try{await restore();alert('学习记录已恢复并核验，页面将重新载入。');location.reload();return}
    catch(error){alert(`恢复未能完成核验：${error.message}`)}
    await render();
  };
}
async function boot(){
  try{await openDB();if(!(await all('questions')).length)await importQuestions();await render()}
  catch(error){
    app.innerHTML=`<div class="shell"><section class="card"><h1>暂时无法读取学习统计</h1><p class="subtle">${esc(error.message)}</p><button onclick="location.reload()">重试</button></section></div>`;
    protectUpdate('请先重新读取学习记录。');
  }
  refreshPwaUpdates=initPwaUpdates({getBlockReason:()=>updateReason});
}
boot();

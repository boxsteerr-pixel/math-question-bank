import {createRequire} from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url), pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root=path.resolve('docs');
const server=http.createServer((req,res)=>{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';let f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await pw.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
try{
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port+'/question-preview.html');
 const result=await page.evaluate(async()=>{
  const {renderAnalytics}=await import('/releases/v66/js/dashboardCharts.js');
  document.body.innerHTML='<div id="overview"></div><div id="history"></div><div id="knowledge"></div><div id="coverage"></div><div id="correction"></div>';
  const panels=Object.fromEntries(['overview','history','knowledge','coverage','correction'].map(k=>[k,document.getElementById(k)]));
  const dates=Array.from({length:32},(_,i)=>{let d=new Date(Date.UTC(2026,10,1+i));return d.toISOString().slice(0,10)});
  const tasks=[],answers=[];
  for(let i=0;i<32;i++){
   if(i===5)continue;
   const groups=i===20?2:1;
   for(let g=0;g<groups;g++){
    const n=(i+g)%2?10:12, taskDate=g?'2026-09-01':dates[i],ids=Array.from({length:n},(_,j)=>'Q'+String(j+1).padStart(4,'0'));
    tasks.push({date:taskDate,questionIds:ids,phase:'review',submittedOn:dates[i]});
    ids.forEach((id,j)=>{const states=['correct','wrong','unanswered','invalid','manual'];answers.push({date:taskDate,questionId:id,key:taskDate+':'+id,initialOutcome:states[(i+j+g)%5],initialSubmitted:true,submittedOn:dates[i]})});
   }
  }
  tasks.push({date:'2026-08-01',questionIds:['Q0001'],phase:'review'});
  answers.push({date:'2026-08-01',questionId:'Q0001',key:'2026-08-01:Q0001',initialOutcome:'manual',initialSubmitted:true});
  const coverage={attempts:answers.length,done:0,remaining:0,scopedDone:0,scopedRemaining:0,rows:[]};
  renderAnalytics(panels,{tasks,answers,coverage,checkins:[],stats:new Map(),labels:{insufficient_data:'样本不足'},today:'2026-11-30',zone:new Map(),openPoint(){}});
  const output={};
  for(const p of [7,14,30,0]){
   const select=panels.overview.querySelector('[data-period]');select.value=String(p);select.dispatchEvent(new Event('change',{bubbles:true}));
   output[p]=[...panels.overview.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(x=>x.textContent));
  }
  const marks=[...panels.overview.querySelectorAll('svg[aria-label*="首次正确"] g[data-chart-detail]')].map(g=>({detail:g.dataset.chartDetail,cy:g.querySelector('circle')?.getAttribute('cy')}));
  const legend=[...panels.overview.querySelectorAll('.chart-legend button')].map(e=>e.innerText),metrics=panels.overview.querySelector('.home-grid').innerText;
  const undated=panels.overview.innerText.includes('另有 1 题缺少实际提交日期');
  renderAnalytics(panels,{tasks:[],answers:[],coverage,checkins:[],stats:new Map(),labels:{insufficient_data:'样本不足'},today:'2026-11-30',zone:new Map(),openPoint(){}});
  const empty=panels.overview.innerText;
  return {empty,output,marks,legend,metrics,undated};
 });
 const dates=Array.from({length:32},(_,i)=>new Date(Date.UTC(2026,10,1+i)).toISOString().slice(0,10)), rows=[];
 for(let i=0;i<30;i++){
  const date=dates[i], counts=[0,0,0,0,0,0], groups=i===5?0:i===20?2:1;
  for(let g=0;g<groups;g++){const n=(i+g)%2?10:12;for(let j=0;j<n;j++)counts[(i+j+g)%5]++}
  const total=counts.reduce((a,b)=>a+b,0),pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'无有效数据';
  rows.push({date,groups,total,counts,group:pct(counts[0],total),judged:pct(counts[0],counts[0]+counts[1])});
 }
 let pass=0,fail=[];
 for(const r of rows){const actual=result.output[30].find(x=>x[0]===r.date);const expected=r.groups?[r.date,String(r.groups),String(r.total),...r.counts.map(String),r.group,r.judged]:null;if(JSON.stringify(actual??null)===JSON.stringify(expected))pass++;else fail.push({date:r.date,expected,actual})}
 assert.deepEqual(fail,[]);
 for(const n of [7,14,30]){const expected=rows.slice(30-n).filter(r=>r.groups).map(r=>r.date);assert.deepEqual(result.output[n].map(x=>x[0]),expected)}
 assert.deepEqual(result.output[0].map(x=>x[0]),dates.filter((_,i)=>i!==5));
 assert.equal(result.undated,true);
 assert.match(result.metrics,/71\/353 题[\s\S]*71\/142 题/);
 assert.deepEqual(result.legend.map(x=>Number(x.match(/\n(\d+) ·/)?.[1])),[71,71,70,70,71,0]);
 assert.match(result.empty,/无有效数据/);
 assert.match(result.empty,/暂无可定位到提交日的记录/);
 for(const r of rows.filter(x=>x.groups)){const mark=result.marks.find(x=>x.detail.startsWith(r.date));assert.ok(mark);assert.ok(Math.abs(Number(mark.cy)-(155-120*r.counts[0]/r.total))<1e-8);assert.ok(mark.detail.includes(r.group))}
 const output=JSON.stringify({pass,fail,rows,legend:result.legend,metrics:result.metrics},null,2);
 fs.writeFileSync(path.resolve('../tmp/v080-trend-result.json'),output);
 console.log(output);
 await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
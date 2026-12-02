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
  const tasks=[
    {date:'2026-11-01',submittedOn:'2026-11-01',phase:'review',questionIds:[]},
    {date:'2026-11-02',submittedOn:'2026-11-02',phase:'review',questionIds:['Q0001','Q0002']},
    {date:'2026-11-12',submittedOn:'2026-11-12',phase:'review',questionIds:['Q0003']},{date:'2026-11-13',submittedOn:'2026-11-13',phase:'review',questionIds:['Q0004']},{date:'2026-11-23',submittedOn:'2026-11-23',phase:'review',questionIds:['Q0005']}
  ];
  const answers=[{date:'2026-11-02',questionId:'Q0001',initialOutcome:'correct',initialSubmitted:true},{date:'2026-11-12',questionId:'Q0003',initialOutcome:'wrong',initialSubmitted:true},{date:'2026-11-13',questionId:'Q0004',initialOutcome:'unanswered',initialSubmitted:true},{date:'2026-11-23',questionId:'Q0005',initialOutcome:'correct',initialSubmitted:true}];
  const coverage={attempts:2,done:2,remaining:0,scopedDone:2,scopedRemaining:0,rows:[]};
  renderAnalytics(panels,{tasks,answers,coverage,checkins:[],stats:new Map(),labels:{insufficient_data:'样本不足'},today:'2026-11-30',zone:new Map(),openPoint(){}});
  const output={};
  for(const p of [7,14,30,0]){
   const select=panels.overview.querySelector('[data-period]');select.value=String(p);select.dispatchEvent(new Event('change',{bubbles:true}));
   output[p]=[...panels.overview.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(x=>x.textContent));
  }
  const marks=[...panels.overview.querySelectorAll('svg[aria-label*="首次正确"] g[data-chart-detail]')].map(g=>({detail:g.dataset.chartDetail,cy:g.querySelector('circle')?.getAttribute('cy'),x:g.querySelector('rect')?.getAttribute('x'),line:!!g.querySelector('path')}));
  const legend=[...panels.overview.querySelectorAll('.chart-legend button')].map(e=>e.innerText),metrics=panels.overview.querySelector('.home-grid').innerText;
  const undated=panels.overview.innerText.includes('另有 1 题缺少实际提交日期');
  renderAnalytics(panels,{tasks:[],answers:[],coverage,checkins:[],stats:new Map(),labels:{insufficient_data:'样本不足'},today:'2026-11-30',zone:new Map(),openPoint(){}});
  const empty=panels.overview.innerText;
  return {empty,output,marks,legend,metrics,undated};
 });
 const rows=result.output[30], marks=result.marks;
 assert.deepEqual(rows.map(r=>r[0]),['2026-11-02','2026-11-12','2026-11-13','2026-11-23']);
 assert.deepEqual(rows[0],['2026-11-02','1','2','1','0','0','0','0','1','历史数据不可用','100.0%']);
 assert.equal(marks.length,4);
 assert.equal(marks[0].cy,undefined);
 assert.equal(marks[1].cy,'155');
 assert.ok(!JSON.stringify(marks).includes('NaN'));
 assert.equal(rows[2][5],'1'); assert.equal(rows[2][9],'0.0%'); assert.equal(rows[2][10],'无有效数据');
 assert.ok(Math.abs((Number(marks[3].x)-Number(marks[2].x))/(Number(marks[2].x)-Number(marks[1].x))-10)<1e-8);
 assert.equal(marks[2].line,true); assert.equal(marks[3].line,false);
 for(const size of [{width:768,height:1024},{width:1024,height:768},{width:390,height:844}]){
   await page.setViewportSize(size);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(overflow<=1,'page overflow '+overflow);
 }
 console.log('PASS zero and missing outcomes',JSON.stringify({rows,marks}));
 await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
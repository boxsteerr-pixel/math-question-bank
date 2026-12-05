import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root=path.resolve('docs'),server=http.createServer((req,res)=>{let n=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';let f=path.resolve(root,n);if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)});
const srcCacheId=(await import('node:fs')).default.readdirSync(new URL('../docs/releases/',import.meta.url)).map(d=>d.match(/^v\d+$/)?.[0]).filter(Boolean).sort().at(-1);
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,b=await pw.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),c=await (async()=>{const ctx=await b.newContext({viewport:{width:1024,height:768}});await ctx.addInitScript(id=>{globalThis.__releaseId=id},srcCacheId);return ctx})(),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(base+'/');await p.locator('#start').waitFor();
 const fixture=await p.evaluate(async()=>{const db=await import('/releases/'+globalThis.__releaseId+'/js/db.js');const task=(await db.all('dailyTasks'))[0],ids=task.questionIds;
 const patterns=[[true],[false,true],[false,false,true],[false],[],[false,false],[false,false,false]];
 for(let i=0;i<patterns.length;i++){const a=patterns[i],unknown=i===5, pending=i===3||i===4, loop={version:1,validCorrections:a.length,correctionAttempts:unknown?[]:a.map((correct,j)=>({number:j+1,correct,answer:['1'],at:Date.now()})),outcome:pending?null:unknown?'historical_unknown':i===1?'hint':i===2?'answer':'independent'};await db.put('answers',{key:task.date+':'+ids[i],date:task.date,questionId:ids[i],initialSubmitted:true,initialOutcome:'wrong',firstAttemptCorrect:false,resolved:!pending,corrected:!pending,learningLoop:loop})}
 return {ids,date:task.date}});
 await p.goto(base+'/parent.html');await p.locator('#tab-correction').click();await p.getByText('订正次数分析',{exact:true}).waitFor();
 const facts=await p.evaluate(async()=>{const db=await import('/releases/'+globalThis.__releaseId+'/js/db.js'),charts=await import('/releases/'+globalThis.__releaseId+'/js/dashboardCharts.js'),answers=await db.all('answers');return {stages:charts.observedStages(answers),final:charts.finalCorrectionCounts(answers)}});
 assert.deepEqual(facts.stages.map(s=>[s.participants,s.correct,s.incorrect,s.unknown]),[[6,1,3,2],[4,1,1,2],[2,1,0,1]]);
 assert.deepEqual(facts.final.map(x=>x[1]),[1,1,1,1,2,1]);
 const body=await p.locator('#panel-correction').innerText();assert.match(body,/参与 6 · 正确 1 · 错误 3 · 历史未知 2/);assert.match(body,/4\/7/);assert.match(body,/无提示订正|独立订正/);
 assert.equal(await p.locator('.correction-stack').count(),3);await p.getByRole('heading',{name:'历史订正提交次数',exact:true}).waitFor();
 await p.locator('.correction-stack').first().locator('..').locator('button').click();assert.match(await p.locator('#panel-correction .chart-selection').first().innerText(),/参与 6/);
 fs.mkdirSync('reports/v083-screenshots',{recursive:true});await p.screenshot({path:'reports/v083-screenshots/correction-ipad.png',fullPage:true});
 for(const [width,height] of [[768,1024],[1024,768],[390,844]]){await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await p.locator('[data-theme-select]').selectOption('dark');await p.screenshot({path:'reports/v083-screenshots/correction-mobile-dark.png',fullPage:true});
 const empty=await p.evaluate(async()=>{const m=await import('/releases/'+globalThis.__releaseId+'/js/dashboardCharts.js');return {stages:m.observedStages([]),final:m.finalCorrectionCounts([])}});
 assert.ok(empty.stages.every(s=>s.rate===null));assert.ok(empty.final.every(([,n])=>n===0));
 const emptyContext=await (async()=>{const ctx=await b.newContext();await ctx.addInitScript(id=>{globalThis.__releaseId=id},srcCacheId);return ctx})(),emptyPage=await emptyContext.newPage();await emptyPage.goto(base+'/parent.html');await emptyPage.locator('#tab-correction').click();await emptyPage.getByText('订正次数分析',{exact:true}).waitFor();assert.match(await emptyPage.locator('#panel-correction').innerText(),/暂无数据/);await emptyContext.close();assert.deepEqual(errors,[]);
 console.log('PASS correction evidence, charts, empty state, iPad/mobile and dark mode',JSON.stringify(facts));
}finally{await c.close();await b.close();await new Promise(r=>server.close(r))}

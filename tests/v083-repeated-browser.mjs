import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')),root=path.resolve('docs');
const server=http.createServer((req,res)=>{const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,n);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)});
const srcCacheId=(await import('node:fs')).default.readdirSync(new URL('../docs/releases/',import.meta.url)).map(d=>d.match(/^v\d+$/)?.[0]).filter(Boolean).sort().at(-1);
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,b=await pw.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),c=await (async()=>{const ctx=await b.newContext({viewport:{width:1024,height:768}});await ctx.addInitScript(id=>{globalThis.__releaseId=id},srcCacheId);return ctx})(),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(base+'/');await p.locator('#start').waitFor();
 const fixture=await p.evaluate(async()=>{
  const db=await import('/releases/'+globalThis.__releaseId+'/js/db.js'),engine=await import('/releases/'+globalThis.__releaseId+'/js/questionEngine.js'),ui=await import('/releases/'+globalThis.__releaseId+'/js/ui.js');
  const task=(await db.all('dailyTasks'))[0],id=task.questionIds[0],day=engine.today(),old=ui.dateOffset(day,-10),oldTime=Date.now()-10*86400000;
  await db.put('dailyTasks',{date:old,questionIds:[id],items:[{questionId:id,sourceType:'review'}],phase:'complete',submittedOn:old});
  await db.put('answers',{key:old+':'+id,date:old,questionId:id,initialSubmitted:true,firstAttemptCorrect:false,gaveUp:false,attemptCount:3,firstAnswer:['1'],finalAnswer:['2'],correctionInputs:['2'],corrected:true,resolved:true,submittedOn:old,submittedAt:oldTime,endTime:oldTime+1000});
  task.items=task.items.map(item=>item.questionId===id?{...item,sourceType:'wrong_review'}:item);task.phase='review';task.submittedOn=day;await db.put('dailyTasks',task);
  await db.put('answers',{key:day+':'+id,date:day,questionId:id,initialSubmitted:true,initialOutcome:'wrong',firstAttemptCorrect:false,firstAnswer:['3'],corrected:false,resolved:false,submittedOn:day,submittedAt:Date.now(),learningLoop:{version:1,validCorrections:2,correctionAttempts:[{number:1,correct:false,answer:['4'],at:Date.now()-3000,hintViewed:false,answerViewed:false},{number:2,correct:false,answer:['5'],at:Date.now()-2000,hintViewed:true,answerViewed:false}]}});
  return {id,old,day,before:await db.all('answers')};
 });
 await p.goto(base+'/parent.html');await p.locator('#tab-correction').click();await p.getByText('反复错题追踪',{exact:true}).waitFor();
 const section=p.locator('section').filter({has:p.getByText('反复错题追踪',{exact:true})}).last(),summary=section.locator('[data-repeat-summary]');
 await p.waitForFunction(()=>document.querySelector('[data-repeat-summary]')?.textContent.includes('跨任务日期重复首错 1 道'));
 assert.match(await summary.innerText(),/有效订正至少两次 1 道.*历史多次提交 1 道.*订正成功后再错 1 道.*错题复习再错 1 道/);
 const row=section.locator('details.answer-key').first();await row.locator('summary').first().click();assert.match(await row.innerText(),/重点关注/);
 const events=row.locator(':scope > details');assert.equal(await events.count(),2);
 const current=events.filter({hasText:fixture.day}).first();await current.locator('summary').click();assert.match(await current.innerText(),/尚未解锁/);assert.equal(await current.getByText('标准答案',{exact:false}).count(),0);
 const old=events.filter({hasText:fixture.old}).first();await old.locator('summary').click();assert.match(await old.innerText(),/尚未解锁/);assert.equal(await row.locator('[data-repeat-explanation], a').count(),0);
 await section.scrollIntoViewIfNeeded();fs.mkdirSync('reports/v083-screenshots',{recursive:true});await p.screenshot({path:'reports/v083-screenshots/repeated-errors.png',fullPage:true});
 await section.locator('[data-repeat-period]').selectOption('7');assert.match(await summary.innerText(),/跨任务日期重复首错 0 道/);assert.match(await summary.innerText(),/订正成功后再错 1 道/);
 for(const order of ['review','corrections','legacy','date'])await section.locator('[data-repeat-sort]').selectOption(order);
 for(const size of [{width:768,height:1024},{width:390,height:844}]){await p.setViewportSize(size);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
 const after=await p.evaluate(async()=>(await import('/releases/'+globalThis.__releaseId+'/js/db.js')).all('answers'));assert.deepEqual(after,fixture.before);assert.deepEqual(errors,[]);
 await p.evaluate(async({day,id})=>{const db=await import('/releases/'+globalThis.__releaseId+'/js/db.js'),rows=await db.all('answers'),r=rows.find(x=>x.date===day&&x.questionId===id);await db.put('answers',{...r,corrected:true,resolved:true});},fixture);
 await p.reload();await p.locator('#tab-correction').click();const unlocked=p.locator('section').filter({has:p.getByText('反复错题追踪',{exact:true})}).last().locator('details.answer-key').first();await unlocked.locator('summary').first().click();await unlocked.locator(':scope > details').first().locator('summary').click();await p.waitForFunction(()=>[...document.querySelectorAll('[data-repeat-explanation]')].some(el=>el.textContent.includes('标准答案')));
 console.log('PASS repeated errors, time filter, sort, chronology, visibility guard and read-only rendering');
}finally{await c.close();await b.close();await new Promise(r=>server.close(r))}
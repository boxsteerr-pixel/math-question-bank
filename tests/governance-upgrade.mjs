import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createRequire} from 'node:module';
const root=process.env.GOVERNANCE_BUILD_ROOT;if(!root)throw Error('GOVERNANCE_BUILD_ROOT is required');
const srcCache='grade7-math-'+fs.readFileSync('development-source/assets/js/version.js','utf8').match(/cacheVersion:'grade7-math-(v\d+)'/)[1];
const git=(...args)=>execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,...args]);
const legacy=process.env.GOVERNANCE_LEGACY==='v052',oldRef=legacy?'918f5d24bf97a9ddf4ef7611983fe2b8b1b2472b':'7747760a';
const names=legacy?git('ls-tree','-r','--name-only',oldRef).toString().trim().split(/\r?\n/).filter(n=>/^(js|css|data|icons)\//.test(n)||['index.html','parent.html','question-preview.html','manifest.json','service-worker.js'].includes(n)):['index.html','parent.html','question-preview.html','manifest.json','service-worker.js'];
const old=new Map(names.map(n=>[n,git('show',`${oldRef}:${legacy?'':'docs/'}${n}`)]));
let stage='old';const server=http.createServer((req,res)=>{const n=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(n.includes('..')||n.includes('\\'))return res.writeHead(400).end();let data;if(stage==='old'&&old.has(n))data=old.get(n);else{const f=path.join(n.startsWith('releases/v68/')?'docs':root,n);if(fs.existsSync(f)&&fs.statSync(f).isFile())data=fs.readFileSync(f)}if(!data){console.error('HTTP 404',stage,n);return res.writeHead(404).end()}res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(n)]||'application/octet-stream');res.end(data)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';const require=createRequire(import.meta.url);let pw;try{pw=require('playwright')}catch{pw=require(path.join(process.env.PLAYWRIGHT_MODULE_ROOT||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'),'playwright'))};
let browser;try{browser=await pw.chromium.launch({executablePath:process.env.PWA_TEST_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});const c=await browser.newContext();let p=await c.newPage();
 { // Bounded retries for the legacy fixture load: the old page may navigate when its
   // service worker takes control; retry the load without weakening any assertion.
   let loaded=false;
   for(let attempt=0;attempt<4&&!loaded;attempt++){
     try{
       if(attempt>0){p=await c.newPage()}
       await p.goto(url);await p.locator('#start').waitFor();await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(1000);
       try{await p.reload()}catch(error){if(!error.message.includes('ERR_ABORTED'))throw error}
       await p.locator('#start').waitFor();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
       loaded=true;
     }catch(error){
       const transient=error.message.includes('Execution context was destroyed')||error.message.includes('Target closed')||error.message.includes('Navigation');
       if(attempt===3||!transient)throw error;
       try{await p.close()}catch{}
       await new Promise(r=>setTimeout(r,1500));
     }
   }
 }assert.equal(await p.evaluate(()=>MATH_PWA_VERSION.cacheVersion),legacy?'grade7-math-v34':'grade7-math-v68');
 const before=await p.evaluate(async legacy=>{const d=await import(legacy?'/js/db.js':'/releases/v68/js/db.js');const task=(await d.all('dailyTasks'))[0];await d.put('answers',{key:task.date+':'+task.questionIds[0],date:task.date,questionId:task.questionIds[0],draftSaved:true,currentInputs:['synthetic fixture']});const x={};for(const s of ['dailyTasks','answers','wrongQuestions','knowledgeStats','questionHistory','checkins','settings'])x[s]=await d.all(s);return {stores:x,version:d.DB_VERSION}},legacy);assert.equal(before.version,legacy?3:4);
 stage='new';let waiting=false;for(let i=0;i<4&&!waiting;i++){await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});try{await p.waitForFunction(async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.waiting?.state==='installed'},null,{timeout:5000});waiting=true}catch{console.log('retry update',i+1,await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return {active:r?.active?.state,installing:r?.installing?.state,waiting:r?.waiting?.state}}))}}assert(waiting,'v69 did not reach waiting state');assert.equal(await p.evaluate(()=>MATH_PWA_VERSION.cacheVersion),legacy?'grade7-math-v34':'grade7-math-v68');
 await p.close();await new Promise(r=>setTimeout(r,1500));
 { // Bounded reload retries while waiting for the new worker to activate (timing-robust; assertion unchanged).
   let activated=false;
   for(let attempt=0;attempt<4&&!activated;attempt++){
     p=await c.newPage();await p.goto(url);await p.locator('#start').waitFor();
     try{await p.waitForFunction(cache=>globalThis.MATH_PWA_VERSION?.cacheVersion===cache,srcCache,{timeout:20000});activated=true}
     catch(error){if(attempt===3)throw error;await p.close();await new Promise(r=>setTimeout(r,1500))}
   }
 }
 const after=await p.evaluate(async id=>{const d=await import('/releases/'+id+'/js/db.js'),x={};for(const s of ['dailyTasks','answers','wrongQuestions','knowledgeStats','questionHistory','checkins','settings'])x[s]=await d.all(s);return {stores:x,version:d.DB_VERSION}},srcCache.slice(12));assert.equal(after.version,4);
 if(legacy){const prior=before.stores.settings.find(x=>x.key==='questionBankVersion'),next=after.stores.settings.find(x=>x.key==='questionBankVersion');assert.equal(prior?.value,'2026.10.368');assert.equal(next?.value,'2026.11.600');prior.value=next.value;console.log('Expected migration: questionBankVersion 2026.10.368 → 2026.11.600')}
 assert.deepEqual(after.stores,before.stores);
 await c.setOffline(true);await p.reload();await p.locator('#start').waitFor();console.log(`PASS actual ${legacy?'v0.5.2 DB3':'v68 DB4'}→built ${srcCache} waiting activation, complete learning-store comparison and offline startup`);await c.close();
}finally{await browser?.close();await new Promise(r=>server.close(r))}

import http from 'node:http';import path from 'node:path';import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')),root=path.resolve('docs');
let future=false;
const mock="self.addEventListener('install',e=>{});self.addEventListener('message',e=>{if(e.data.type==='GET_RELEASE')setTimeout(()=>e.ports[0].postMessage({appVersion:'0.8.3',cacheVersion:'grade7-math-v69'}),200);if(e.data.type==='TEST_ACTIVATE')self.skipWaiting()})";
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://x').pathname.slice(1)||'index.html',file=path.resolve(root,n);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');if(future&&n==='service-worker.js')return res.end(mock);fs.createReadStream(file).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,b=await pw.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),c=await b.newContext(),p=await c.newPage();
try{
 await p.goto(origin);await p.locator('#start').waitFor();await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.locator('#start').waitFor();
 const save=async phase=>p.evaluate(async phase=>{const cache=await caches.open('grade7-math-v69-staging');await cache.put(new URL('./.pwa-update/progress',location.href),new Response(JSON.stringify({phase,reason:'测试失败',done:3,total:104,updatedAt:Date.now()-86400000})))},phase);
 await save('waiting');await p.reload();await p.locator('#start').waitFor();await p.waitForTimeout(1500);assert.equal(await p.locator('#app-update').count(),0);
 await save('failed');await p.reload();await p.locator('#start').waitFor();await p.getByText(/更新失败：测试失败/).waitFor();
 await save('waiting');await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForTimeout(1000);assert.equal(await p.locator('#app-update').count(),0);
 future=true;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()});
 for(let i=0;i<150;i++){if(await p.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting)))break;await p.waitForTimeout(100)}
 assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state),'installed');
 await p.getByText(/发现新版本 v0.8.3/).waitFor({timeout:10000});await p.getByText(/资源已校验/).waitFor();
 await p.evaluate(async()=>{document.dispatchEvent(new Event('visibilitychange'));(await navigator.serviceWorker.getRegistration()).waiting.postMessage({type:'TEST_ACTIVATE'})});
 await p.waitForTimeout(1200);assert.equal(await p.getByText(/资源已校验/).count(),0);
 console.log('PASS stale waiting, persisted failure, foreground reconciliation, real waiting handshake and worker-change race');
}finally{await c.close();await b.close();await new Promise(r=>server.close(r))}
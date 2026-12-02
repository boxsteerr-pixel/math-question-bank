import http from 'node:http';import path from 'node:path';import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {baselineEntries} from './v082-upgrade.mjs';
const require=createRequire(import.meta.url),pw=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')),root=path.resolve('docs'),old=baselineEntries();let baseline=true;
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://x').pathname.slice(1)||'index.html',file=path.resolve(root,n);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');if(baseline&&old.has(n))return res.end(old.get(n));fs.createReadStream(file).pipe(res)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,b=await pw.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),c=await b.newContext(),p=await c.newPage(),observer=await c.newPage(),cdp=await c.newCDPSession(observer),versions=[];await cdp.send('ServiceWorker.enable');cdp.on('ServiceWorker.workerVersionUpdated',e=>versions.push(...e.versions));
try{
 await p.goto(origin);await p.locator('#start').waitFor();await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.locator('#start').waitFor();assert.equal(await p.evaluate(()=>MATH_PWA_VERSION.cacheVersion),'grade7-math-v67');
 baseline=false;
 for(let i=0;i<40;i++){await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update().catch(()=>{})});if(await p.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting)))break;await p.waitForTimeout(250)}
 assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state),'installed');
 const waitId=versions.filter(v=>v.status==='installed').at(-1)?.versionId;assert.ok(waitId);
 await p.close();for(let i=0;i<150&&!versions.some(v=>v.versionId===waitId&&v.status==='activated');i++)await observer.waitForTimeout(200);
 assert.ok(versions.some(v=>v.versionId===waitId&&v.status==='activated'));
 const next=await c.newPage();await next.goto(origin);await next.locator('#start').waitFor();await next.locator('#app-update-success').waitFor();
 assert.equal(await next.evaluate(()=>MATH_PWA_VERSION.cacheVersion),'grade7-math-v68');
 assert.equal(await next.evaluate(()=>globalThis.__releaseGuard.valid),true);
 console.log('PASS actual v67-v68 activation and success after initialized page and matching controller');
}finally{await c.close();await b.close();await new Promise(r=>server.close(r))}
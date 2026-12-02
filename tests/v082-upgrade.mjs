import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const base='a85e149527ca3b9426d3f7c76523f8e49b366134';
const entries=['index.html','parent.html','question-preview.html','manifest.json','service-worker.js'];
export function baselineEntries() {
  return new Map(entries.map(file=>[file,execFileSync('git',['show',base+':docs/'+file])]));
}

export async function verifyUpgrade(browser,origin,state) {
  const context=await browser.newContext({timezoneId:'America/Los_Angeles'});
  let page=await context.newPage();
  await page.clock.install({time:new Date('2026-11-30T20:00:00-08:00')});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const readRelease=async type=>page.evaluate(async type=>{
    const reg=await navigator.serviceWorker.getRegistration();
    const worker=type==='controller'?navigator.serviceWorker.controller:reg?.[type];
    if(!worker)return null;
    return new Promise(resolve=>{
      const channel=new MessageChannel(),timeout=setTimeout(()=>resolve(null),1000);
      channel.port1.onmessage=event=>{clearTimeout(timeout);resolve(event.data.cacheVersion)};
      worker.postMessage({type:'GET_RELEASE'},[channel.port2]);
    });
  },type);
  async function waitForWorker(predicate){
    const deadline=Date.now()+30000;
    do {
      const status=await page.evaluate(async()=>{
        const worker=await navigator.serviceWorker.getRegistration();
        return {installing:worker?.installing?.state,waiting:worker?.waiting?.state,active:worker?.active?.state};
      });
      if(predicate(status))return;
      await page.waitForTimeout(100);
    } while(Date.now()<deadline);
    const state=await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(),c=await caches.open('grade7-math-v68-staging'),p=await c.match(new URL('./.pwa-update/progress',location.href));return {installing:r?.installing?.state,waiting:r?.waiting?.state,progress:p?await p.json():null}});
    assert.fail('service worker did not reach expected state: '+JSON.stringify(state));
  }
  const readData=(version,p=page)=>p.evaluate(async version=>{
    const db=await import('/releases/v'+version+'/js/db.js');
    return {answers:await db.all('answers'),dailyTasks:await db.all('dailyTasks'),checkins:await db.all('checkins'),
      history:await db.all('questionHistory'),stats:await db.all('knowledgeStats'),wrong:await db.all('wrongQuestions'),settings:await db.all('settings'),dbVersion:db.DB_VERSION};
  },version);
  try {
    await page.goto(origin);
    await page.locator('#start').waitFor();
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.reload();
    await page.locator('#start').waitFor();
    assert.equal(await readRelease('controller'),'grade7-math-v67');
    let backup=await page.evaluate(async()=>{
      const db=await import('/releases/v67/js/db.js'),backup=await import('/releases/v67/js/backup.js');
      const [task]=await db.all('dailyTasks');
      await db.put('answers',{key:task.date+':'+task.questionIds[0],date:task.date,questionId:task.questionIds[0],draftSaved:true,currentInputs:['x^2/2']});
      await (await import('/releases/v67/js/questionEngine.js')).saveQuestionTypeMix({choice:1});
      return backup.exportBackup();
    });
    let before=await readData(67);
    assert.equal(before.dbVersion,4);
    if(process.argv.includes('--corrupt'))await page.evaluate(async()=>{const cache=await caches.open('grade7-math-v67');await cache.put(new URL('./releases/v67/data/questions.json',location.href),new Response('corrupt'))});
    if(process.argv.includes('--offline')){
      await context.setOffline(true);
      await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update().catch(()=>{})});
      await page.locator('#start').click();
      await page.locator('.question-nav').waitFor();
      const choices=page.locator('[data-choice]');
      if(await choices.count())await choices.first().click();else await page.locator('[data-answer]').first().fill('2');
      await page.locator('#save-home').click();
      await page.locator('#confirm').click();
      await page.locator('#start').waitFor();
      backup=await page.evaluate(async()=>(await import('/releases/v67/js/backup.js')).exportBackup());
      before=await readData(67);
      await page.close();page=await context.newPage();
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin);await page.locator('#start').waitFor();
      assert.equal(await readRelease('controller'),'grade7-math-v67');
      assert.deepEqual(await readData(67),before);
      await context.setOffline(false);
    }
    state.baseline=false;
    if(!process.argv.includes('--measure')&&!process.argv.includes('--offline')){
    state.failAsset=true;
    // Let the baseline page finish its own startup registration before exercising update().
    for(let i=0;i<5&&state.failHits===0;i++){
      await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update().catch(()=>{});});
      for(let j=0;j<200&&state.failHits<2;j++)await page.waitForTimeout(100);
    }
    assert.equal(state.failHits,2,'both v68 download attempts must receive the injected error');
    await waitForWorker(status=>!status.installing&&!status.waiting);
    const failedProgress=await page.evaluate(async()=>{const c=await caches.open('grade7-math-v68-staging'),r=await c.match(new URL('./.pwa-update/progress',location.href));return r&&r.json()});
    assert.equal(failedProgress.phase,'failed');
    assert.equal(failedProgress.attempt,2);
    if(process.argv.includes('--stall-header'))assert.equal(failedProgress.stage,'request');
    if(process.argv.includes('--stall-body'))assert.equal(failedProgress.stage,'body');
    assert.equal(await readRelease('waiting'),null);
    assert.equal(await readRelease('controller'),'grade7-math-v67');
    assert.equal(await page.locator('#start').isVisible(),true);
    assert.deepEqual(await readData(67),before);
    state.failAsset=false;
    }
    state.measuring=true;state.requests=0;state.bytes=0;
    const updateStarted=Date.now();
    await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update();});
    await waitForWorker(status=>status.waiting==='installed');
    const durationMs=Date.now()-updateStarted;state.measuring=false;console.log('SERVER_METRICS',JSON.stringify({requests:state.requests,bytes:state.bytes,durationMs}));
    const marker=await page.evaluate(async()=>{
      const cache=await caches.open('grade7-math-v68');
      const response=await cache.match(new URL('./.pwa-update/pending',location.href));
      return {notice:response?await response.json():null, caches:await caches.keys(), keys:(await cache.keys()).length};
    });
    assert.equal(marker.notice?.to,'grade7-math-v68',JSON.stringify(marker));
    assert.equal(await readRelease('controller'),'grade7-math-v67');
    const files=[...fs.readFileSync(new URL('../docs/service-worker.js',import.meta.url),'utf8').matchAll(/^\s*"(\.\/[^"]+)"/gm)].map(match=>match[1]);
    files.unshift('./');
    const missing=await page.evaluate(async files=>{
      const cache=await caches.open('grade7-math-v68'),missing=[];
      for(const file of files)if(!await cache.match(new URL(file,location.href)))missing.push(file);
      return missing;
    },files);
    assert.deepEqual(missing,[]);
    if(!process.argv.includes('--baseline-full')){
    const progress=await page.evaluate(async()=>{const c=await caches.open('grade7-math-v68-staging');return (await c.match(new URL('./.pwa-update/progress',location.href))).json()});assert.equal(progress.done,progress.total);assert.ok(progress.reused>0);if(process.argv.includes('--corrupt'))assert.ok(state.questionRequests>=1);console.log('UPDATE_METRICS',JSON.stringify({...progress,elapsedMs:Date.now()-updateStarted}));
    }
    await page.close();
    page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.waitForTimeout(1000);
    await page.goto(origin);
    await page.locator('#start').waitFor();
    assert.equal(await readRelease('controller'),'grade7-math-v68');
    assert.deepEqual(await readData(68),before);
    await page.locator('#app-update-success').waitFor();
    await page.locator('#app-update-success button').click();
    await page.reload();
    await page.locator('#start').waitFor();
    assert.equal(await page.locator('#app-update-success').count(),0);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#start').waitFor();
    await context.setOffline(false);
    const restored=await page.evaluate(async backup=>{
      const db=await import('/releases/v68/js/db.js');
      await (await import('/releases/v68/js/backup.js')).importBackup(backup);
      return {tasks:await db.all('dailyTasks'),answers:await db.all('answers'),bank:(await db.all('questions')).length};
    },backup);
    assert.deepEqual(restored.tasks,before.dailyTasks);
    assert.deepEqual(restored.answers,before.answers);
    assert.equal(restored.bank,600);
    assert.deepEqual(errors,[]);
    console.log('通过：v67→v68 更新失败后重试、旧页继续工作、等待安全激活、离线启动、107+ 缓存资源核对、DB4 数据逐库一致、旧备份恢复');
  } finally {
    await context.close();
  }
}

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {verifyEvidenceFlows} from './v080-evidence-flows.mjs';
import {verifyStudentFlows} from './v080-student-flows.mjs';
import {baselineEntries,verifyUpgrade} from './v082-cache-upgrade.mjs';

const root=fileURLToPath(new URL('../docs/',import.meta.url)), require=createRequire(import.meta.url);
let playwright;
try {playwright=require('playwright')} catch {
  playwright=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
}
const executablePath=process.env.PWA_TEST_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const screenshots=process.env.V080_SCREENSHOTS||fileURLToPath(new URL('../reports/v080-screenshots/',import.meta.url));
fs.mkdirSync(screenshots,{recursive:true});
const upgrade=process.argv.includes('--upgrade'), flows=process.argv.includes('--flows');
const state={baseline:upgrade,failAsset:false,failHits:0,questionRequests:0,measuring:false,requests:0,bytes:0}, baseline=upgrade?baselineEntries():new Map();
const mime={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((request,response)=>{
  const name=decodeURIComponent(new URL(request.url,'http://localhost').pathname).slice(1)||'index.html';
  const file=path.resolve(root,name);
  if(!file.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return response.writeHead(404).end();
  response.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  response.setHeader('Cache-Control','no-store');
  if(!state.baseline&&name==='releases/v68/data/questions.json')state.questionRequests++;
  if(state.failAsset&&name==='releases/v68/js/updateManager.js'){state.failHits++;if(process.argv.includes('--stall-header'))return;if(process.argv.includes('--stall-body')){response.writeHead(200);response.write('partial');return}return response.writeHead(503).end()}
  if(state.baseline&&baseline.has(name))return response.end(baseline.get(name));
  if(!state.baseline&&name==='service-worker.js'){
    const source=fs.readFileSync(file,'utf8');
    const injected="if(!await staging.match(new URL('./.pwa-update/injected',scope))){await staging.put(new URL('./.pwa-update/injected',scope),new Response('1'));throw Error('injected cache write failure')} await staging.put(url,response);";
    return response.end(source.replace('await staging.put(url,response);',injected));
  }
  if(state.measuring&&(name.startsWith('releases/v68/')||['index.html','parent.html','question-preview.html','manifest.json'].includes(name))){state.requests++;state.bytes+=fs.statSync(file).size}
  if(!state.baseline&&name==='service-worker.js'&&process.argv.includes('--baseline-full'))return response.end(execFileSync('git',['show','a85e149527ca3b9426d3f7c76523f8e49b366134:docs/service-worker.js']).toString().replaceAll('v67','v68'));
  if(!state.baseline&&name==='service-worker.js'&&(process.argv.includes('--stall-header')||process.argv.includes('--stall-body')))return response.end(fs.readFileSync(file,'utf8').replace('REQUEST_TIMEOUT_MS=60000','REQUEST_TIMEOUT_MS=1000'));
  fs.createReadStream(file).pipe(response);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try {
  const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const hashes=fs.readFileSync(new URL('../reports/v080-baseline-assets.sha256',import.meta.url),'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  for(const row of hashes){
    const [expected,file]=row.split('  ');
    for(const version of [64,65])assert.equal(hash(path.join(root,'releases','v'+version,file)),expected,file);
  }
  const bank=JSON.parse(fs.readFileSync(path.join(root,'releases/v65/data/questions.json'),'utf8'));
  assert.equal(bank.length,600);
  assert.equal(new Set(bank.map(q=>q.id)).size,600);
  const {ALL_KNOWLEDGE_POINTS}=await import('../docs/releases/v65/js/knowledgePoints.js');
  assert.equal(ALL_KNOWLEDGE_POINTS.length,29);
  assert.deepEqual(ALL_KNOWLEDGE_POINTS.filter(id=>!bank.some(q=>q.knowledgePoint===id)),['F13_EQUATION']);
  console.log('通过：600 道唯一题目，29 个知识点，'+hashes.length+' 个数据及图片文件逐一匹配 SHA-256');
  browser=await playwright.chromium.launch({executablePath});
  if(upgrade){await verifyUpgrade(browser,origin,state);process.exitCode=0}
  else {
  const context=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true,timezoneId:'America/Los_Angeles'});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  const shot=async name=>page.screenshot({path:path.join(screenshots,name+'.png'),fullPage:false});
  const layout=async()=>{
    const dimensions=await page.evaluate(()=>({shell:document.documentElement.scrollWidth,viewport:innerWidth}));
    assert.ok(dimensions.shell<=dimensions.viewport+1,JSON.stringify(dimensions));
    await page.locator('#app h1').waitFor();
    assert.equal(await page.locator('#app h1').count(),1);
  };
  await page.goto(origin);
  await page.locator('#start').waitFor();
  await page.locator('#start').click();
  await page.locator('.question-nav button').first().waitFor();
  assert.equal(await page.locator('.question-nav button').count(),12);
  assert.equal(await page.locator('.rail').count(),0);
  await page.goto(origin);
  const fixture=await page.evaluate(async()=>{
    const db=await import('/releases/v65/js/db.js');
    const {today}=await import('/releases/v65/js/questionEngine.js');
    const {dateOffset}=await import('/releases/v65/js/ui.js');
    const scoring=await import('/releases/v65/js/scoringPolicy.js');
    const all=await db.all('questions'),byId=new Map(all.map(q=>[q.id,q]));
    const date=today(),practice=dateOffset(date,-1),hist=dateOffset(date,-10),recent=dateOffset(date,-2);
    await db.saveSetting('unfinishedPracticeStartDate',recent);
    const selected=['Q0163','Q0573','Q0397',
      all.find(q=>q.answerType==='rational_multiple_blank').id,
      ...all.filter(q=>q.answerType==='expression'&&q.id!=='Q0163').slice(0,8).map(q=>q.id)];
    const make=async(day,ids,phase,extra={})=>{
      const task=scoring.freezeTaskScoringPolicy({date:day,phase,questionIds:ids,items:ids.map(questionId=>({questionId,sourceType:'review'})),...extra},ids.map(id=>byId.get(id)));
      await db.put('dailyTasks',task);
      return task;
    };
    await make(practice,selected.slice(0,10),'practice',{startedAt:Date.now()-18000});
    const key=practice+':'+selected[4];
    await db.put('answers',{date:practice,key,questionId:selected[4],draftSaved:true,currentInputs:['4x']});
    const first=['correct','wrong','wrong','wrong','wrong','wrong','unanswered','invalid','manual','correct'];
    for(const [day,ids] of [[hist,selected.slice(0,10)],[recent,selected]]){
      const task=await make(day,ids,'review',{submittedOn:recent,startedAt:Date.now()-120000,endedAt:Date.now()-60000});
      for(const [index,questionId] of ids.entries()){
        const outcome=first[index]||'correct';
        const verdict={correct:true,wrong:false}[outcome]??null;
        const outcomes={1:'independent',2:'hint',3:'answer',4:'historical_unknown'};
        const known=outcomes[index],corrected=!!known;
        const n=({1:1,2:2,3:3,4:2,5:1})[index]||0;
        const attempts=Array.from({length:n},(_,i)=>({number:i+1,correct:corrected&&i===n-1,answer:['7'],at:Date.now()-10000}));
        const learningLoop={version:1,validCorrections:n,outcome:known??null,legacyUnknown:index===4,correctionAttempts:index===4?[]:attempts};
        await db.put('answers',{...scoring.freezeAttemptScoringPolicy(task,questionId),date:day,key:day+':'+questionId,questionId,
          submittedOn:recent,initialOutcome:outcome,initialSubmitted:true,firstAnswer:[index===0?byId.get(questionId).answer:'7'],
          firstAttemptCorrect:verdict,unanswered:outcome==='unanswered',invalidInput:outcome==='invalid',manualCheck:outcome==='manual',
          corrected,resolved:corrected||outcome==='correct'||outcome==='unanswered'||outcome==='invalid',learningLoop});
      }
    }
    await db.put('checkins',{date:recent,taskDates:[hist,recent],firstCorrect:6,wrong:10,totalQuestions:22,completedAt:Date.now()});
    return {date,practice,hist,recent,key,selected};
  });
  await page.reload();
  await page.locator('[data-batch="'+fixture.practice+'"]').waitFor();
  assert.match(await page.locator('[data-batch="'+fixture.practice+'"]').locator('..').innerText(),/已暂存 1 题.*共 10 题/);
  await shot('01-student-home');
  await page.locator('[data-batch="'+fixture.practice+'"]').click();
  await page.locator('.question-nav button').first().waitFor();
  assert.equal(await page.locator('.question-nav button').count(),10);
  await shot('02-ipad-landscape-practice');
  await page.setViewportSize({width:768,height:1024});
  await layout();
  await shot('03-ipad-portrait-practice');
  const input=page.locator('[data-answer]').first();
  await input.fill('x^3/2');
  await input.evaluate(el=>el.setSelectionRange(2,3));
  await page.locator('[data-key="4"]').click();
  assert.equal(await input.inputValue(),'x^4/2');
  await page.locator('[data-key="⌫"]').click();
  assert.equal(await input.inputValue(),'x^/2');
  await input.fill('3');
  await page.locator('[data-go="2"]').click();
  await page.locator('#confirm').click();
  await page.locator('.choice-option').first().waitFor();
  await shot('04-choice');
  await page.locator('.choice-option').first().click();
  await page.locator('[data-go="3"]').click();
  await page.locator('#confirm').click();
  const blanks=page.locator('[data-answer]');
  await blanks.nth(1).waitFor();
  assert.ok(await blanks.count()>=2);
  await blanks.nth(1).fill('x');
  await page.locator('[data-key="²"]').click();
  assert.equal(await blanks.nth(1).inputValue(),'x²');
  assert.equal(await blanks.first().inputValue(),'');
  await blanks.first().fill('1');
  await page.locator('[data-go="4"]').click();
  await page.locator('#confirm').click();
  await page.waitForFunction(()=>document.querySelector('[data-answer]')?.value==='4x');
  assert.equal(await page.locator('[data-answer]').first().inputValue(),'4x');
  await page.locator('#save-home').click();
  await page.locator('#confirm').click();
  await page.locator('[data-batch="'+fixture.recent+'"]').click();
  await page.locator('#submit').waitFor();
  assert.equal(await page.locator('.standard-answer').count(),0);
  await shot('05-correction');
  await page.locator('#back').click();
  const originalQuestion=page.locator('article').filter({has:page.getByText('第 2 题',{exact:true})});
  await originalQuestion.getByText('查看AI辅助解析',{exact:true}).click();
  await originalQuestion.getByText('题目来源：独立原创',{exact:true}).waitFor();
  const images=page.locator('details').filter({has:page.getByText('查看原件截图对照（点击图片放大）',{exact:true})});
  await images.first().locator('summary').click();
  const image=images.first().locator('img').first();
  await image.scrollIntoViewIfNeeded();
  assert.ok(await image.evaluate(el=>el.complete&&el.naturalWidth>0));
  const popup=page.waitForEvent('popup');
  await image.click();
  const large=await popup;
  await large.waitForLoadState();
  assert.match(large.url(),/releases\/v65\/data\/original-images\//);
  await large.close();
  await shot('06-original-explanation');
  await page.locator('#back').click();
  await page.locator('#settings').click();
  await page.locator('.scope-chapter').first().waitFor();
  assert.equal(await page.locator('.scope-chapter').count(),5);
  assert.equal(await page.locator('.scope-chapter input').count(),29);
  const stock=await page.locator('#scope-status').innerText();
  await page.locator('[data-toggle-chapter]').first().click();
  assert.notEqual(await page.locator('#scope-status').innerText(),stock);
  await page.locator('[data-toggle-chapter]').first().click();
  assert.equal(await page.locator('#scope-status').innerText(),stock);
  await shot('07-learning-scope');
  await page.locator('#cancel').click();
  for(const [width,height] of [[768,1024],[1024,768],[390,844],[1440,900]]){
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      await page.locator('[data-theme-select]').selectOption(theme);
      await layout();
    }
  }
  await page.locator('#parent').click();
  await page.locator('#tab-overview').waitFor();
  await page.locator('[data-theme-select]').selectOption('light');
  const before=await page.evaluate(async()=>{
    const db=await import('/releases/v65/js/db.js');
    return Promise.all(['answers','dailyTasks','knowledgeStats','checkins','settings'].map(db.all));
  });
  const facts=await page.evaluate(async fixture=>{
    const db=await import('/releases/v65/js/db.js');
    const chart=await import('/releases/v65/js/dashboardCharts.js');
    const answers=await db.all('answers'),tasks=await db.all('dailyTasks');
    const groups=tasks.filter(t=>[fixture.hist,fixture.recent].includes(t.date));
    const data=chart.dashboardData(groups,answers);
    return {data,empty:chart.dashboardData([],[]),categories:chart.correctionCategories(answers),stages:chart.observedStages(answers),
      coverage:(await import('/releases/v65/js/coverage.js')).calculateCoverage({questions:await db.all('questions'),answers})};
  },fixture);
  assert.deepEqual(facts.data.total,{correct:6,wrong:10,unanswered:2,invalid:2,manual:2,unavailable:0});
  assert.equal(facts.data.days[0].date,fixture.recent);
  assert.equal(facts.data.days[0].groups,2);
  assert.equal(facts.empty.days.length,0);
  assert.deepEqual(facts.categories.map(([,n])=>n),[2,2,2,2,2,0]);
  assert.deepEqual(facts.stages.map(x=>[x.participants,x.correct,x.unknown,x.judged]),[[10,2,2,8],[6,2,2,4],[2,2,0,2]]);
  assert.deepEqual([facts.coverage.done,facts.coverage.attempts,facts.coverage.repeats],[12,22,10]);
  assert.match(await page.locator('#panel-overview .home-grid').innerText(),/27\.3%[\s\S]*37\.5%[\s\S]*22 次/);
  await page.locator('#panel-overview .chart-legend button').first().click();
  assert.match(await page.locator('#panel-overview .chart-selection').first().innerText(),/6\/22/);
  await shot('08-parent-overview');
  for(const [key,name] of [['history','09-parent-history'],['knowledge','10-knowledge-matrix'],['coverage','11-bank-coverage'],['correction','12-correction-analysis'],['system','13-system-management']]){
    await page.locator('#tab-'+key).click();
    assert.equal(await page.locator('#panel-'+key).isVisible(),true);
    if(key==='history'){
      await page.locator('#panel-history [data-period]').selectOption('0');
      const detail=page.locator('#panel-history .chart-table');
      await detail.locator('summary').click();
      assert.match(await detail.innerText(),/22[\s\S]*27\.3%/);
      await detail.locator('summary').click();
      await page.locator('#panel-history .viz-card > summary').click();
      await page.locator('#panel-history .heatmap button.checked').click();
      assert.match(await page.locator('#panel-history .chart-selection').last().innerText(),/22 题/);
    }
    if(key==='knowledge'){
      assert.equal(await page.locator('[data-point]').count(),29);
      await page.locator('[data-point]').first().click();
      assert.match(await page.locator('[data-point-detail]').innerText(),/库存.*已刷.*未刷/);
      await page.locator('#tab-knowledge').scrollIntoViewIfNeeded();
    }
    if(key==='coverage'){
      const legend=page.locator('#panel-coverage .chart-legend').first();
      assert.match(await legend.innerText(),/12 · 2\.0%[\s\S]*588 · 98\.0%/);
    }
    if(key==='system'){
      assert.match(await page.locator('#panel-system').innerText(),/v0\.8\.0[\s\S]*2026\.11\.600[\s\S]*DB4[\s\S]*grade7-math-v65/);
      assert.equal(await page.locator('#save-mix').isEnabled(),true);
    }
    await page.evaluate(()=>scrollTo(0,0));
    await shot(name);
  }
  await page.locator('#tab-overview').click();
  await page.locator('[data-theme-select]').selectOption('dark');
  await shot('14-dark-parent-overview');
  for(const [width,height] of [[768,1024],[1024,768],[390,844],[1440,900]]){
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      await page.locator('[data-theme-select]').selectOption(theme);
      for(const tab of ['overview','history','knowledge','coverage','correction','system']){
        await page.locator('#tab-'+tab).click();
        await layout();
      }
    }
  }
  const after=await page.evaluate(async()=>{
    const db=await import('/releases/v65/js/db.js');
    return Promise.all(['answers','dailyTasks','knowledgeStats','checkins','settings'].map(db.all));
  });
  assert.deepEqual(after,before);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();
  await page.locator('#tab-overview').waitFor();
  assert.equal(await page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),true);
  const cached=await page.evaluate(async()=>{
    const cache=await caches.open('grade7-math-v65');
    return (await cache.keys()).map(request=>new URL(request.url).pathname);
  });
  assert.ok(cached.includes('/releases/v65/js/dashboardCharts.js'));
  assert.ok(cached.includes('/releases/v65/data/original-images/Q0163-v071-1.png'));
  assert.equal(cached.filter(name=>name.includes('/v64/')).length,0);
  await context.setOffline(true);
  await page.goto(origin+'/#task='+fixture.hist);
  await page.getByText('本组已统一提交').waitFor();
  const offlineImage=page.getByAltText('原始解析截图，点击查看大图').first();
  await offlineImage.locator('..').locator('..').locator('summary').click();
  await offlineImage.scrollIntoViewIfNeeded();
  assert.ok(await offlineImage.evaluate(el=>el.complete&&el.naturalWidth>0));
  assert.deepEqual(errors,[]);
  console.log('通过：代表性视口 × 两主题、页面截图、真实 IndexedDB 的混合任务与暂存流程、图表逐项核对、展示操作无数据库写入、离线原件图片');
  if(flows){
    await context.setOffline(false);
    await verifyStudentFlows(page,origin,fixture);
    await verifyEvidenceFlows(page,origin,fixture);
    assert.deepEqual(errors,[]);
  }
  await context.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}

import assert from 'node:assert/strict';

export async function verifyEvidenceFlows(page,origin,fixture) {
  const candidate='/releases/v65/js/';
  const read=key=>page.evaluate(async key=>(await import('/releases/v65/js/db.js')).get('answers',key),key);
  async function untilRecord(id,predicate) {
    const key=fixture.recent+':'+id;
    for(let i=0;i<40;i++){
      const row=await read(key);
      if(predicate(row))return row;
      await page.waitForTimeout(100);
    }
    assert.fail('missing correction evidence for '+key);
  }
  async function submit() {
    await page.locator('#submit').click();
    await page.locator('#confirm').click();
  }
  const practice=await page.evaluate(async({fixture,candidate})=>{
    const db=await import(candidate+'db.js'), scoring=await import(candidate+'scoringPolicy.js');
    const choice=await db.get('questions','Q0397'), hint=await db.get('questions','Q0573'), manual=await db.get('questions',fixture.selected[8]);
    if(!choice||!hint||!manual)throw Error('fixture questions not found');
    const task=await db.get('dailyTasks',fixture.recent), ids=task.questionIds.map((id,index)=>index===2?choice.id:id);
    const questions=await Promise.all(ids.map(id=>db.get('questions',id)));
    const order=choice.options.map(option=>option.id), wrong=order.find(id=>id!==choice.correctOptionIds[0]);
    const items=task.items.map((item,index)=>({...item,questionId:ids[index]}));
    const next=scoring.freezeTaskScoringPolicy({...task,questionIds:ids,items,phase:'review',choiceOptionSnapshots:{[choice.id]:choice.options},choiceOptionOrders:{[choice.id]:order}},questions);
    await db.put('dailyTasks',next);
    for(const {q,value,outcome} of [{q:manual,value:'7',outcome:'manual'},{q:choice,value:wrong,outcome:'wrong'},{q:hint,value:'x/(x+3)',outcome:'wrong'}]){
      const record={...scoring.freezeAttemptScoringPolicy(next,q.id),key:fixture.recent+':'+q.id,date:fixture.recent,questionId:q.id,submittedOn:fixture.recent,firstAnswer:[value],currentInputs:[value],initialSubmitted:true,initialOutcome:outcome,
        firstAttemptCorrect:outcome==='manual'?null:false,manualCheck:outcome==='manual',resolved:false,learningLoop:{version:1,validCorrections:0,invalidInputs:0,outcome:null}};
      await db.put('answers',record);
    }
    return {manual:{id:manual.id,answer:manual.answer},choice:{id:choice.id,order,wrong,correct:choice.correctOptionIds[0]},hint:{id:hint.id,answer:hint.answer}};
  },{fixture,candidate});

  await page.goto(origin+'/index.html');
  await page.locator('[data-batch="'+fixture.recent+'"]').click();
  await page.locator('#parent-correct').waitFor();
  for(const [index,value] of (Array.isArray(practice.manual.answer)?practice.manual.answer:[practice.manual.answer]).entries()){
    await page.locator('[data-answer]').nth(index).fill(String(value));
  }
  await submit();
  const manual=await untilRecord(practice.manual.id,row=>row?.manualResolutionCorrect);
  assert.equal(manual.initialOutcome,'manual');
  await page.locator('.choice-option').first().waitFor();
  const first=await page.locator('[data-choice]').evaluateAll(elements=>elements.map(el=>el.dataset.choice));
  assert.notDeepEqual(first,practice.choice.order);
  await page.locator('[data-choice="'+practice.choice.wrong+'"]').click();
  await submit();
  const wrong=await untilRecord(practice.choice.id,row=>row?.learningLoop?.choiceOrderAttempt===1);
  const next=wrong.learningLoop.choiceOrder;
  assert.notDeepEqual(next,first);
  await page.waitForFunction(ids=>Array.from(document.querySelectorAll('[data-choice]')).map(el=>el.dataset.choice).join('|')===ids.join('|'),next);
  await page.locator('[data-choice="'+practice.choice.correct+'"]').click();
  await submit();
  const choice=await untilRecord(practice.choice.id,row=>row?.corrected);
  assert.deepEqual(choice.firstAnswer,[practice.choice.wrong]);
  assert.deepEqual(choice.learningLoop.correctionAttempts[0].choiceSnapshot.order,first);
  assert.deepEqual(choice.learningLoop.correctionAttempts[1].choiceSnapshot.order,next);
  await page.locator('[data-answer]:not([type=hidden])').fill('x/(x+3)');
  await submit();
  await page.locator('#ai-hint summary').click();
  const hinted=await untilRecord(practice.hint.id,row=>row?.learningLoop?.hintViewedAt);
  assert.equal(hinted.learningLoop.validCorrections,1);
  assert.equal(await page.locator('#reveal').count(),0);
  await page.locator('[data-answer]').fill(practice.hint.answer);
  await submit();
  const solved=await untilRecord(practice.hint.id,row=>row?.corrected);
  assert.equal(solved.learningLoop.outcome,'hint');
  assert.equal(solved.learningLoop.correctionAttempts.at(-1).hintViewed,true);
  assert.deepEqual(solved.firstAnswer,['x/(x+3)']);
  await page.goto(origin+'/parent.html');

  const openSystem=async()=>page.locator('#tab-system').click();
  const currentMix=()=>page.evaluate(async()=>(await import('/releases/v65/js/questionEngine.js')).getQuestionTypeMix());
  const backup=await page.evaluate(async()=>(await import('/releases/v65/js/backup.js')).exportBackup());
  await openSystem();
  await page.locator('#choice-target').fill('4');
  await page.locator('#save-mix').click();
  await page.getByText('已保存，仅影响尚未生成的任务。').waitFor();
  await page.locator('#backup-file').setInputFiles({name:'v080-test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.getByText('确认恢复备份',{exact:true}).first().waitFor();
  page.once('dialog',dialog=>dialog.accept());
  const restoreNav=page.waitForNavigation();
  await page.locator('#confirm-restore').click();
  await restoreNav;
  await openSystem();
  assert.equal((await currentMix()).choice,3);
  await page.locator('#restore-point').click();
  page.once('dialog',dialog=>dialog.accept());
  const rollbackNav=page.waitForNavigation();
  await page.locator('#confirm-restore').click();
  await rollbackNav;
  await openSystem();
  assert.equal((await currentMix()).choice,4);
  console.log('通过：待人工确认重新输入、选择题重排和稳定选项快照、提示辅助订正、家长恢复预览和恢复前快照回退');
}

import assert from 'node:assert/strict';

export async function verifyStudentFlows(page,origin,fixture) {
  const readRecord=(date,id)=>page.evaluate(async key=>(await import('/releases/v65/js/db.js')).get('answers',key),date+':'+id);
  const readQuestion=id=>page.evaluate(async id=>(await import('/releases/v65/js/db.js')).get('questions',id),id);
  async function recordWhen(date,id,predicate) {
    for(let i=0;i<40;i++){
      const row=await readRecord(date,id);
      if(predicate(row))return row;
      await page.waitForTimeout(100);
    }
    assert.fail('record was not saved: '+date+':'+id);
  }
  async function submitCorrection(values) {
    for(const [index,value] of values.entries())await page.locator('[data-answer]').nth(index).fill(value);
    await page.locator('#submit').click();
    await page.locator('#confirm').click();
  }

  await page.goto(origin+'/index.html');
  await page.locator('[data-batch="'+fixture.practice+'"]').click();
  for(let i=0;i<10;i++){
    await page.locator('#giveup,#final-submit').first().waitFor();
    if(await page.locator('#final-submit').isVisible())break;
    const question=await page.locator('.question-heading').innerText();
    await page.locator('#giveup').click();
    await page.waitForFunction(previous=>document.querySelector('#final-submit')||document.querySelector('.question-heading')?.textContent!==previous,question);
  }
  await page.locator('#final-submit').click();
  await page.getByText('本组已统一提交').waitFor();
  const submitted=await readRecord(fixture.practice,fixture.selected[0]);
  assert.equal(submitted.initialOutcome,'wrong');
  assert.deepEqual(submitted.firstAnswer,['3']);
  assert.equal((await readRecord(fixture.practice,fixture.selected[1])).initialOutcome,'unanswered');
  assert.equal((await readRecord(fixture.practice,fixture.selected[2])).firstAnswer.length,1);
  await page.locator('#correct').click();
  let corrected;
  for(let index=0;index<10&&!corrected;index++){
    await page.locator('.question-heading').waitFor();
    const position=Number((await page.locator('.question-heading').innerText()).match(/第 (\d+)/)?.[1]);
    const q=await readQuestion(fixture.selected[position-1]);
    if(q.questionType==='single_choice'){
      await page.locator('[data-choice="'+q.correctOptionIds[0]+'"]').click();
      await page.locator('#submit').click();
      await page.locator('#confirm').click();
    }else{
      const values=Array.isArray(q.answer)?q.answer:[q.answer];
      await submitCorrection(values.map(String));
    }
    const row=await recordWhen(fixture.practice,q.id,row=>row?.corrected||row?.manualResolved);
    if(q.id===fixture.selected[0])corrected=row;
    else await page.waitForFunction(previous=>!document.querySelector('.question-heading')?.textContent.includes('第 '+previous+' /'),position);
  }
  assert.ok(corrected,'historical batch must include the independently corrected item');
  assert.equal(corrected.learningLoop.outcome,'independent');
  assert.deepEqual(corrected.firstAnswer,submitted.firstAnswer);
  await page.locator('#correction-home,#back').first().waitFor();
  if(await page.locator('#correction-home').isVisible())await page.locator('#correction-home').click();
  else await page.locator('#back').click();
  await page.locator('[data-batch="'+fixture.recent+'"]').click();
  const pending=await readQuestion(fixture.selected[5]);
  await page.locator('#submit').waitFor();
  await submitCorrection(['999999']);
  await page.locator('#reveal').waitFor();
  assert.equal(await page.locator('.standard-answer').count(),0);
  await page.locator('#reveal').click();
  await page.locator('.answer-key').filter({hasText:'标准答案'}).first().waitFor();
  await submitCorrection([pending.answer]);
  const afterReveal=await recordWhen(fixture.recent,pending.id,row=>row?.corrected);
  assert.equal(afterReveal.learningLoop.outcome,'answer');
  assert.equal(afterReveal.learningLoop.validCorrections,3);
  const manualId=fixture.selected[8];
  await page.locator('#parent-correct').waitFor();
  page.once('dialog',dialog=>dialog.accept('对照题面与等价算式核验'));
  await page.locator('#parent-correct').click();
  const manual=await recordWhen(fixture.recent,manualId,row=>row?.manualResolved);
  assert.equal(manual.initialOutcome,'manual');
  assert.equal(manual.manualDecision.correct,true);
  await page.goto(origin+'/parent.html');
  await page.locator('#tab-system').click();
  const snapshot=await page.evaluate(async()=>(await import('/releases/v65/js/db.js')).all('dailyTasks'));
  await page.locator('#choice-target').fill('3');
  await page.locator('#save-mix').click();
  await page.getByText('已保存，仅影响尚未生成的任务。').waitFor();
  const result=await page.evaluate(async()=>({
    mix:await (await import('/releases/v65/js/questionEngine.js')).getQuestionTypeMix(),
    tasks:await (await import('/releases/v65/js/db.js')).all('dailyTasks')
  }));
  assert.equal(result.mix.choice,3);
  assert.deepEqual(result.tasks,snapshot);
  console.log('通过：历史 10 题整组提交、首次事实、留空、独立订正、答案解锁后订正、家长人工确认和题型保存');
}

import assert from 'node:assert/strict';
globalThis.document={documentElement:{dataset:{}},addEventListener(){}};
const {dashboardData,historyMonths}=await import('../development-source/assets/js/dashboardCharts.js');
const task=(date,submittedOn,count)=>({date,submittedOn,phase:'complete',questionIds:Array.from({length:count},(_,i)=>date+'-'+i)});
const tasks=[task('2025-12-31','2026-01-02',10),task('2026-01-03','2026-01-03',12),task('2026-01-06','2026-01-06',12),task('2024-12-01','2024-12-01',10)];
const answers=tasks.flatMap(t=>t.questionIds.map((questionId,i)=>({date:t.date,questionId,initialSubmitted:true,initialOutcome:i===0?'wrong':'correct'})));
answers.splice(2,1);const checkins=[{date:'2026-01-02'},{date:'2026-01-06'},{date:'2024-12-01'}];const before=JSON.stringify({tasks,answers,checkins}),data=dashboardData(tasks,answers),snap=JSON.stringify(data);
const groups=historyMonths(data.days,checkins,'2026-01-10');assert.deepEqual(groups.map(m=>m.month),['2026-01','2024-12']);assert.deepEqual(groups[0].days.map(d=>d.date),['2026-01-06','2026-01-03','2026-01-02']);assert.equal(groups[0].total,34);assert.equal(groups[0].checkins,2);assert.equal(groups[0].unknown,1);assert.equal(groups[0].judged,33);assert.equal(groups[0].open,true);assert.equal(groups[1].open,false);
assert.deepEqual(historyMonths(data.days,checkins,'2026-02-01').map(m=>m.open),[true,false]);assert.deepEqual(historyMonths([],[],'2026-01-01'),[]);assert.equal(JSON.stringify({tasks,answers,checkins}),before);assert.equal(JSON.stringify(dashboardData(tasks,answers)),snap);console.log('PASS grouping, actual submission dates, old/new lengths, unknown and read-only');

// Existing submissions have an unknown disclosure history; never infer independence.
export const loopFor = row => row?.learningLoop || null;
export function newLearningLoop(){return {version:1,validCorrections:0,invalidInputs:0,hintViewedAt:null,answerViewedAt:null,outcome:null}}
export function revealAllowed(row){return Boolean(row?.learningLoop && row.learningLoop.validCorrections>=2 && !row.learningLoop.answerViewedAt && !row.resolved)}
export function answerVisible(row){return row?.firstAttemptCorrect===true || Boolean(row?.learningLoop?.answerViewedAt)}
export function correctionHint(question){
  const text=String(question?.knowledgePoint||'')+' '+String(question?.subKnowledgePoint||'');
  if(/因式/.test(text))return '检查是否提取了公因式，并考虑常用乘法公式。';
  if(/幂/.test(text))return '检查幂的运算规则、底数和指数。';
  if(/分式|分数/.test(text))return '检查分母、通分和运算顺序。';
  return '检查运算顺序、符号和括号，再重新计算。';
}
export function applyCorrection(row,values,verdict,{invalid=false,now=Date.now()}={}){
  const loop={...(row.learningLoop||{...newLearningLoop(),legacyUnknown:true})};
  const next={...row,learningLoop:loop,correctionInputs:[...values]};
  if(!values.some(Boolean)||verdict.unanswered){next.feedback={kind:'correction',text:'请先作答；本次不计入有效订正。'};return next}
  if(invalid||verdict.invalidInput){loop.invalidInputs++;next.feedback={kind:'correction',text:'输入格式有误，请检查后重试；本次不计入有效订正。'};return next}
  if(verdict.manualCheck){next.feedback={kind:'correction',text:'系统暂时无法可靠判定，请调整输入或请家长协助；本次不计入有效订正。'};return next}
  loop.validCorrections++;
  if(verdict.correct){loop.outcome=row.initialOutcome==='manual'?'manual':loop.legacyUnknown?'historical_unknown':loop.answerViewedAt?'answer':loop.hintViewedAt?'hint':'independent';next.finalAnswer=[...values];next.corrected=true;next.resolved=true;next.endTime=now;next.feedback=null}
  else {next.feedback={kind:'correction',text:'本次订正不正确，请继续思考。'};if(loop.validCorrections===1&&!loop.hintAvailableAt)loop.hintAvailableAt=now}
  return next;
}
export function summarizeLoop(rows){
  const firstWrong=rows.filter(r=>r.initialOutcome==='wrong'||(!r.initialOutcome&&r.firstAttemptCorrect===false));
  const firstCorrect=rows.filter(r=>r.initialOutcome==='correct'||(!r.initialOutcome&&r.firstAttemptCorrect===true&&!r.manualDecision&&!r.manualResolved)).length;
  const count=kind=>firstWrong.filter(r=>r.learningLoop?.outcome===kind).length;
  const independent=count('independent'),hint=count('hint'),answer=count('answer');
  return {total:firstWrong.length,firstCorrect,judged:firstCorrect+firstWrong.length,independent,hint,answer,unknown:firstWrong.filter(r=>!r.learningLoop||r.learningLoop.legacyUnknown||r.learningLoop.outcome==='historical_unknown').length,pending:firstWrong.filter(r=>!r.resolved).length,
    noAnswer:independent+hint};
}
// A later independently correct answer to a different, comparably difficult
// input question is evidence, not a claim that the knowledge point is mastered.
export function transferEvidence(row,rows,questions){
  const byId=new Map(questions.map(q=>[q.id,q])),original=byId.get(row.questionId);
  if(!original||!Number.isFinite(Number(original.difficulty)))return null;
  const candidates=rows.filter(other=>other.date>row.date&&other.questionId!==row.questionId&&other.initialOutcome==='correct');
  for(const candidate of candidates){const question=byId.get(candidate.questionId);if(!question||question.questionType==='single_choice'||question.knowledgePoint!==original.knowledgePoint||!Number.isFinite(Number(question.difficulty))||Math.abs(Number(question.difficulty)-Number(original.difficulty))>1)continue;return {date:candidate.date,questionId:candidate.questionId}}
  return null;
}
export function transferCandidates(row,questions,enabled){
  const original=questions.find(q=>q.id===row.questionId);
  if(!original||!enabled.includes(original.knowledgePoint)||!Number.isFinite(Number(original.difficulty)))return [];
  return questions.filter(q=>q.id!==original.id&&q.questionType!=='single_choice'&&q.knowledgePoint===original.knowledgePoint&&Number.isFinite(Number(q.difficulty))&&Math.abs(Number(q.difficulty)-Number(original.difficulty))<=1);
}

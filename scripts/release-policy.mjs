import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
export function classify(paths, chartSafe=false){
 const safe=paths.every(p=>p==='AGENTS.md'||p.startsWith('reports/')||p.startsWith('tests/')||p==='scripts/build-future.mjs'||p==='scripts/governance-gate.mjs'||p==='scripts/release-policy.mjs'||p==='development-source/assets/css/style.css'||p==='development-source/assets/js/dashboardCharts.js'&&chartSafe);
 return safe?'routine':'high';
}
export function validate(auth,context){
 if(!auth||auth.approved!==true||auth.approvalSource!=='explicit-user-authorization')throw Error('Missing explicit user authorization');
 for(const key of ['candidateCommit','baselineCommit','appVersion','cacheVersion','questionBankVersion'])if(!auth[key]||auth[key]!==context[key])throw Error('Authorization mismatch: '+key);
 if(!/^[0-9a-f]{40}$/.test(auth.candidateCommit)||!/^\d+\.\d+\.\d+$/.test(auth.appVersion)||!/^grade7-math-v\d+$/.test(auth.cacheVersion))throw Error('Invalid release identity');
 if(auth.risk!==context.risk)throw Error('Risk level does not match changes');
 if(!auth.evidence||auth.evidence.commit!==auth.candidateCommit||auth.evidence.version!==auth.appVersion||!['passed','pass-with-approved-retry'].includes(auth.evidence.currentTests)||(auth.evidence.currentTests==='pass-with-approved-retry'&&auth.evidence.originalFailurePreserved!==true)||auth.evidence.historyTests!=='passed'||auth.evidence.dataProtection!=='passed'||auth.evidence.upgradeOffline!=='passed')throw Error('Required cumulative test evidence missing');
 if(context.risk==='high'&&(auth.evidence.fullRegression!=='passed'||auth.evidence.independentReview!=='passed'||!auth.evidence.reviewer||auth.evidence.reviewedCommit!==auth.candidateCommit))throw Error('High-risk release requires complete regression and independent review');
 if(!Array.isArray(auth.evidence.files)||auth.evidence.files.length<2||auth.evidence.files.some(f=>!f.path||!/^[a-f0-9]{64}$/.test(f.sha256)))throw Error('Evidence file identities missing');
 return true;
}
export function releaseContext(auth){
 const head=git('rev-parse','HEAD'),candidate=git('rev-parse',`${auth.candidateCommit}^{commit}`),baseline=git('rev-parse',`${auth.baselineCommit}^{commit}`);
 if(head!==candidate||git('rev-parse','refs/remotes/origin/main')!==baseline)throw Error('Candidate HEAD or formal baseline mismatch');
 execFileSync('git',['merge-base','--is-ancestor',baseline,candidate]);
 if(git('status','--porcelain'))throw Error('Candidate working tree is not clean');
 const paths=git('diff','--name-only',baseline,candidate).split('\n').filter(Boolean);
 let chartSafe=false;
 if(paths.includes('development-source/assets/js/dashboardCharts.js')){
  const name='development-source/assets/js/dashboardCharts.js',old=git('show',`${baseline}:${name}`),next=git('show',`${candidate}:${name}`);
  const cleaned=next.replace(/\/\/ Display-only month groups[\s\S]*?(?=const progressBars =)/,'').replace('<section class="card history-records"><h2>学习记录</h2>${historyMonthList(data.days,checkins,today)}</section>','');
  chartSafe=cleaned===old;
 }
 return {candidateCommit:candidate,baselineCommit:baseline,appVersion:auth.appVersion,cacheVersion:auth.cacheVersion,questionBankVersion:auth.questionBankVersion,risk:classify(paths,chartSafe)};
}

export function runMandatoryChecks(checks,execute){for(const check of checks){const result=execute(check);if(result!==0)throw Error('Mandatory safety check failed: '+check)}}

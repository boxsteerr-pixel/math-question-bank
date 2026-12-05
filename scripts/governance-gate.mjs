import fs from 'node:fs';import crypto from 'node:crypto';import {validate,releaseContext,runMandatoryChecks} from './release-policy.mjs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
const output=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'math-gate-')),'site');
const run=(file,args=[],env={})=>{console.log('\n>>>',file,...args);const r=spawnSync(process.execPath,[file,...args],{stdio:'inherit',env:{...process.env,...env}});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)};
if(process.argv.includes('--release')){
 const file=process.env.MATH_RELEASE_AUTH_FILE;if(!file)throw Error('RELEASE BLOCKED: explicit authorization file required');
 const auth=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')),context=releaseContext(auth);validate(auth,context);
 for(const item of auth.evidence.files){const f=path.resolve(item.path);if(!f.startsWith(process.cwd()+path.sep)||!fs.existsSync(f)||crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')!==item.sha256)throw Error('RELEASE BLOCKED: evidence file mismatch');}
 // Every authorization still executes these checks; none is replaced by an approval flag.
 const build=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'math-release-check-')),'site');
 const candidate=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'math-release-candidate-')),'release');
 const checks=['tests/release-policy.mjs','scripts/verify-history.mjs','tests/governance-build.mjs','build','tests/governance-bank.mjs','tests/governance-publish-tool.mjs','candidate-build','candidate-verify','tests/governance-faults.mjs'];
 runMandatoryChecks(checks,check=>{const args=check==='build'?['scripts/build-governance.mjs',build]:check==='candidate-build'?['scripts/build-future.mjs',candidate,auth.appVersion,auth.cacheVersion,auth.questionBankVersion]:check==='candidate-verify'?['tests/release-candidate.mjs',candidate]:[check];const r=spawnSync(process.execPath,args,{stdio:'inherit',env:{...process.env,GOVERNANCE_BUILD_ROOT:build,GOVERNANCE_CANDIDATE_APP:auth.appVersion}});if(r.error)throw r.error;return r.status??1});
 if(context.risk==='high'){run('scripts/governance-gate.mjs');run('scripts/run-historical.mjs');}
 console.log('Validated candidate directory:',candidate);
 console.log(`PASS authorized ${context.risk} release ${auth.appVersion} ${auth.cacheVersion} ${auth.candidateCommit}`);process.exit(0);
}
run('scripts/verify-history.mjs');run('tests/governance-build.mjs');run('scripts/build-governance.mjs',[output]);
const env={GOVERNANCE_BUILD_ROOT:output};
run('tests/governance-bank.mjs',[],env);run('tests/governance-current.mjs',[],env);run('tests/governance-scoring-matrix.mjs',[],env);run('tests/governance-browser.mjs',[],env);
run('tests/governance-reuse.mjs',[],env);run('tests/governance-publish-tool.mjs');run('tests/governance-future.mjs');run('tests/governance-faults.mjs');
run('tests/governance-upgrade.mjs',[],env);run('tests/governance-upgrade.mjs',[],{...env,GOVERNANCE_LEGACY:'v052'});
console.log('\nPASS current-build test suite');

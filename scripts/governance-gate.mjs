import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
const output=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'math-gate-')),'site');
const run=(file,args=[],env={})=>{console.log('\n>>>',file,...args);const r=spawnSync(process.execPath,[file,...args],{stdio:'inherit',env:{...process.env,...env}});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)};
run('scripts/verify-history.mjs');run('tests/governance-build.mjs');run('scripts/build-governance.mjs',[output]);
const env={GOVERNANCE_BUILD_ROOT:output};
run('tests/governance-bank.mjs',[],env);run('tests/governance-current.mjs',[],env);run('tests/governance-scoring-matrix.mjs',[],env);run('tests/governance-browser.mjs',[],env);
run('tests/governance-reuse.mjs',[],env);run('tests/governance-publish-tool.mjs');run('tests/governance-future.mjs');run('tests/governance-faults.mjs');
run('tests/governance-upgrade.mjs',[],env);run('tests/governance-upgrade.mjs',[],{...env,GOVERNANCE_LEGACY:'v052'});
console.log('\nPASS current-build test suite');
if(process.argv.includes('--release')){run('scripts/run-historical.mjs');console.error('RELEASE BLOCKED: full current-version regression coverage and independent WorkBuddy review remain mandatory');process.exit(1)}

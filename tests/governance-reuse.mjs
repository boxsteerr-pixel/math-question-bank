import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
const build=process.env.GOVERNANCE_BUILD_ROOT;if(!build)throw Error('GOVERNANCE_BUILD_ROOT is required');
const srcCacheId=fs.readFileSync('development-source/assets/js/version.js','utf8').match(/cacheVersion:'grade7-math-(v\d+)'/)[1];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'math-reused-tests-'));fs.mkdirSync(path.join(tmp,'tests'));
fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
for(const dir of ['js','data'])fs.cpSync(path.join(build,'releases/'+srcCacheId,dir),path.join(tmp,dir),{recursive:true});
fs.cpSync('tests/fixtures',path.join(tmp,'tests/fixtures'),{recursive:true});
// v0.6.1 assertions explicitly freeze 435-question data and 86 factorization cases.
// Keep that historical fixture intact while testing the scorer built from current source.
fs.copyFileSync('data/questions.json',path.join(tmp,'data/questions.json'));
const cases=['v061-math.mjs'];
for(const name of cases){fs.copyFileSync(path.join('tests',name),path.join(tmp,'tests',name));console.log('>>> reused assertions against built '+srcCacheId+':',name);const r=spawnSync(process.execPath,[path.join('tests',name)],{cwd:tmp,stdio:'inherit',env:process.env});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)}
fs.cpSync(build,path.join(tmp,'docs'),{recursive:true});
for(const name of ['v083-history.mjs','v083-correction.mjs','v083-repeated-browser.mjs']){fs.copyFileSync(path.join('tests',name),path.join(tmp,'tests',name));console.log('>>> reused assertions against built '+srcCacheId+':',name);const r=spawnSync(process.execPath,[path.join('tests',name)],{cwd:tmp,stdio:'inherit',env:process.env});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)}
// Real IndexedDB race/fault tests, with current built modules and the real v0.5.2 Git fixture.
fs.copyFileSync(path.join(build,'releases/'+srcCacheId+'/data/questions.json'),path.join(tmp,'data/questions.json'));
fs.copyFileSync('tests/database-fencing-browser.mjs',path.join(tmp,'tests/database-fencing-browser.mjs'));
console.log('>>> reused assertions against built '+srcCacheId+': database-fencing-browser.mjs');
const r=spawnSync(process.execPath,['tests/database-fencing-browser.mjs'],{cwd:tmp,stdio:'inherit',env:{...process.env,GIT_DIR:path.join(process.cwd(),'.git'),GIT_WORK_TREE:tmp,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'safe.directory',GIT_CONFIG_VALUE_0:tmp.replaceAll('\\','/')}});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1);

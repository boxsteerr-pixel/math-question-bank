import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const release=process.env.GOVERNANCE_BUILD_ROOT;if(!release)throw Error('GOVERNANCE_BUILD_ROOT must point to built output');
const bankRoot=path.join(release,'releases/v69/data'),baseline=JSON.parse(fs.readFileSync('tests/fixtures/v69-data-sha256.json','utf8'));
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const files=walk(bankRoot).map(f=>path.relative(bankRoot,f).replaceAll('\\','/')).sort();assert.deepEqual(files,Object.keys(baseline).sort());
for(const name of files)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(bankRoot,name))).digest('hex'),baseline[name],name);
const questions=JSON.parse(fs.readFileSync(path.join(bankRoot,'questions.json'),'utf8'));assert.equal(questions.length,600);
assert.deepEqual(questions.map(q=>q.id),Array.from({length:600},(_,i)=>`Q${String(i+1).padStart(4,'0')}`));
console.log('PASS 600 IDs and SHA-256 for all',files.length,'bank, explanation and image assets');

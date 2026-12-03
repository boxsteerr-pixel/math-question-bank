import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'math-build-'));
const a=path.join(tmp,'a'),b=path.join(tmp,'b');
const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):e.isFile()?[path.join(dir,e.name)]:[]);
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
for(const out of [a,b])execFileSync(process.execPath,['scripts/build-governance.mjs',out],{stdio:'inherit'});
const relative=dir=>files(dir).map(p=>path.relative(dir,p).replaceAll('\\','/')).sort();
assert.deepEqual(relative(a),relative(b));
for(const file of relative(a))assert.equal(digest(path.join(a,file)),digest(path.join(b,file)),file);
const release='docs/releases/v69',built=path.join(a,'releases/v69');
assert.deepEqual(relative(built),relative(release));
for(const file of relative(release))assert.equal(digest(path.join(release,file)),digest(path.join(built,file)),file);
for(const file of ['index.html','parent.html','question-preview.html','manifest.json','service-worker.js','.nojekyll'])assert.equal(digest(path.join('docs',file)),digest(path.join(a,file)),file);
for(const file of relative(a)){
 const original=execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,'show',`3b6dc0271a720c3305b8ab03d18c4d2848e9deb8:docs/${file}`]);
 assert.deepEqual(fs.readFileSync(path.join(a,file)),original,`baseline Git blob: ${file}`);
}
assert.throws(()=>execFileSync(process.execPath,['scripts/build-governance.mjs',a],{stdio:'pipe'}),'existing output must not be overwritten');
console.log('PASS independent builds, exact v69 and release shell, overwrite protection');

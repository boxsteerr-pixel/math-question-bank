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
// The published baseline is verified independently of mutable development sources.
const versionSource=fs.readFileSync('development-source/assets/js/version.js','utf8'),srcApp=versionSource.match(/appVersion:'([^']+)'/)[1],srcCacheId=versionSource.match(/cacheVersion:'grade7-math-(v\d+)'/)[1];
const release='docs/releases/v69',built=path.join(a,'releases/'+srcCacheId);
const formalPaths=execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,'ls-tree','-r','--name-only','3b6dc0271a720c3305b8ab03d18c4d2848e9deb8','docs/releases/v69'],{encoding:'utf8'}).trim().split(/\r?\n/).map(name=>name.slice('docs/releases/v69/'.length)).sort();
assert.deepEqual(relative(release),formalPaths,'formal version file set');
for(const file of formalPaths){
 const original=execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,'show',`3b6dc0271a720c3305b8ab03d18c4d2848e9deb8:docs/releases/v69/${file}`]);
 assert.deepEqual(fs.readFileSync(path.join(release,file)),original,`formal baseline Git blob: ${file}`);
}
// New versions may add or remove application assets, but every build must match its source.
assert.deepEqual(relative(built),relative('development-source/assets'),'candidate asset set');
for(const file of relative(built))assert.equal(digest(path.join(built,file)),digest(path.join('development-source/assets',file)),`candidate source: ${file}`);
assert.deepEqual(relative(path.join(built,'data')),relative(path.join(release,'data')),'protected data file set');
for(const file of relative(path.join(release,'data')))assert.equal(digest(path.join(built,'data',file)),digest(path.join(release,'data',file)),`protected data: ${file}`);
for(const file of ['index.html','parent.html','question-preview.html','manifest.json','service-worker.js','.nojekyll']){
 const original=execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,'show',`707bb536596c788bbb874a889c9644d13084104c:docs/${file}`]);
 assert.deepEqual(fs.readFileSync(path.join('docs',file)),original,`formal entry Git blob: ${file}`);
 if(file!=='service-worker.js')assert.equal(digest(path.join('development-source/entry',file)),digest(path.join(a,file)),`candidate entry: ${file}`);
}
const worker=fs.readFileSync(path.join(a,'service-worker.js'),'utf8');
const assets=JSON.parse(worker.match(/const assets = (\[[\s\S]*?\])\.map\(/)[1]),hashes=JSON.parse(worker.match(/const RELEASE_HASHES = (\{[^\n]*\});/)[1]);
assert.equal(Object.keys(hashes).length,assets.length);
for(const entry of assets){const name=entry.slice(2),f=path.join(a,name||'index.html');assert.equal(hashes[name].size,fs.statSync(f).size);assert.equal(hashes[name].sha256,digest(f),`candidate manifest: ${name}`)}
assert.throws(()=>execFileSync(process.execPath,['scripts/build-governance.mjs',a],{stdio:'pipe'}),'existing output must not be overwritten');
console.log('PASS independent candidate builds, exact formal v69 baseline, official release shell, protected data, candidate hashes and overwrite protection');

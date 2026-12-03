// Test-only rehearsal; never writes to docs or any existing directory.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';
const out=path.resolve(process.argv[2]||'');const root=process.cwd();if(process.argv.length!==3||out===root||out.startsWith(root+path.sep)||fs.existsSync(out))throw Error('Provide a new directory outside the repository');
fs.mkdirSync(out);const stage1=path.join(out,'stage1'),stage2=path.join(out,'stage2');
execFileSync(process.execPath,['scripts/build-governance.mjs',stage1],{stdio:'inherit'});
fs.cpSync(path.join(stage1,'releases/v69'),path.join(stage1,'releases/v70'),{recursive:true,errorOnExist:true});
const version=path.join(stage1,'releases/v70/js/version.js');let ver=fs.readFileSync(version,'utf8');if(!ver.includes("appVersion:'0.8.3'")||!ver.includes('grade7-math-v69'))throw Error('Unexpected source version');
ver=ver.replace("appVersion:'0.8.3'","appVersion:'0.8.3-test.70'").replace('grade7-math-v69','grade7-math-v70');fs.writeFileSync(version,ver);
fs.cpSync(stage1,stage2,{recursive:true,errorOnExist:true});
for(const name of ['index.html','parent.html','question-preview.html','manifest.json','service-worker.js']){const file=path.join(stage2,name);const body=fs.readFileSync(file,'utf8').replaceAll('releases/v69/','releases/v70/').replaceAll('grade7-math-v69','grade7-math-v70');fs.writeFileSync(file,body)}
const worker=path.join(stage2,'service-worker.js');let sw=fs.readFileSync(worker,'utf8');const assets=JSON.parse(sw.match(/const assets = (\[[\s\S]*?\])\.map\(/)[1]),hashes={};
for(const asset of assets){const name=asset.slice(2),data=fs.readFileSync(path.join(stage2,name||'index.html'));hashes[name]={size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}}
sw=sw.replace(/const RELEASE_HASHES = \{[^\n]*\};/,'const RELEASE_HASHES = '+JSON.stringify(hashes)+';');fs.writeFileSync(worker,sw);
// Recovery rehearsal uses v69 business files with a strictly newer cache version.
const recovery=path.join(out,'recovery');fs.cpSync(stage2,recovery,{recursive:true,errorOnExist:true});
fs.cpSync(path.join(stage1,'releases/v69'),path.join(recovery,'releases/v71'),{recursive:true,errorOnExist:true});
const rv=path.join(recovery,'releases/v71/js/version.js');fs.writeFileSync(rv,fs.readFileSync(rv,'utf8').replace("appVersion:'0.8.3'","appVersion:'0.8.3-recovery.71'").replace('grade7-math-v69','grade7-math-v71'));
for(const name of ['index.html','parent.html','question-preview.html','manifest.json','service-worker.js'])fs.writeFileSync(path.join(recovery,name),fs.readFileSync(path.join(stage1,name),'utf8').replaceAll('releases/v69/','releases/v71/').replaceAll('grade7-math-v69','grade7-math-v71'));
const rw=path.join(recovery,'service-worker.js');let rs=fs.readFileSync(rw,'utf8');const ra=JSON.parse(rs.match(/const assets = (\[[\s\S]*?\])\.map\(/)[1]),rh={};for(const asset of ra){const name=asset.slice(2),data=fs.readFileSync(path.join(recovery,name||'index.html'));rh[name]={size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}}rs=rs.replace(/const RELEASE_HASHES = \{[^\n]*\};/,'const RELEASE_HASHES = '+JSON.stringify(rh)+';');fs.writeFileSync(rw,rs);
console.log('Prepared TEST ONLY v70 in two stages and DB4-compatible v71 recovery, SHA-256 entries:',Object.keys(hashes).length);

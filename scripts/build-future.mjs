// Local preparation only: no Git mutation, network, publication, or deployment.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2),root=process.cwd();if(![1,4].includes(args.length))throw Error('Usage: node scripts/build-future.mjs OUTPUT [APP_VERSION CACHE_VERSION QUESTION_BANK_VERSION]');
const out=path.resolve(args[0]);if(out===root||out.startsWith(root+path.sep)||fs.existsSync(out))throw Error('Provide a new directory outside the repository');
const source=fs.readFileSync('development-source/assets/js/version.js','utf8');
const field=name=>source.match(new RegExp(name+":\\s*'([^']+)'"))?.[1];
const sourceApp=field('appVersion'),sourceCache=field('cacheVersion'),sourceBank=field('questionBankVersion');
const [app,cache,bank]=args.length===4?args.slice(1):['0.8.3-test.70','grade7-math-v70',sourceBank];
const sourceN=Number(sourceCache?.match(/^grade7-math-v(\d+)$/)?.[1]),targetN=Number(cache.match(/^grade7-math-v(\d+)$/)?.[1]);
if(!/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(app)||!Number.isSafeInteger(sourceN)||!Number.isSafeInteger(targetN)||targetN<=sourceN||targetN>=999999)throw Error('Invalid app or target cache version');
const sourceQuestions=JSON.parse(fs.readFileSync('development-source/assets/data/questions.json','utf8'));if(bank!==sourceBank||Number(bank.split('.').at(-1))!==sourceQuestions.length)throw Error('Question bank version must match source data');
for(const n of [targetN,targetN+1])if(fs.existsSync(`docs/releases/v${n}`))throw Error('Target or recovery version already exists');
execFileSync(process.execPath,['scripts/verify-history.mjs'],{stdio:'inherit'});
fs.mkdirSync(out);const stage1=path.join(out,'stage1'),stage2=path.join(out,'stage2'),recovery=path.join(out,'recovery');
execFileSync(process.execPath,['scripts/build-governance.mjs',stage1],{stdio:'inherit'});
const old=`v${sourceN}`,target=`v${targetN}`,back=`v${targetN+1}`;
// Preserve published compatibility paths in every staged site; never overwrite them.
for(const name of ['css','data','icons','js'])if(fs.existsSync(path.join('docs',name)))fs.cpSync(path.join('docs',name),path.join(stage1,name),{recursive:true,errorOnExist:true});
for(const entry of fs.readdirSync('docs/releases',{withFileTypes:true})){if(!entry.isDirectory()||entry.name===old)continue;fs.cpSync(path.join('docs/releases',entry.name),path.join(stage1,'releases',entry.name),{recursive:true,errorOnExist:true})}
function writeVersion(dir,appVersion,id){const file=path.join(dir,'js/version.js');let v=fs.readFileSync(file,'utf8');v=v.replace(`appVersion:'${sourceApp}'`,`appVersion:'${appVersion}'`).replace(`cacheVersion:'${sourceCache}'`,`cacheVersion:'grade7-math-${id}'`);fs.writeFileSync(file,v)}
fs.cpSync(path.join(stage1,'releases',old),path.join(stage1,'releases',target),{recursive:true,errorOnExist:true});writeVersion(path.join(stage1,'releases',target),app,target);
function prepare(dir,id){for(const name of ['index.html','parent.html','question-preview.html','manifest.json','service-worker.js']){const file=path.join(dir,name),base=fs.readFileSync(path.join(stage1,name),'utf8');fs.writeFileSync(file,base.replaceAll(`releases/${old}/`,`releases/${id}/`).replaceAll(sourceCache,`grade7-math-${id}`))}
 const worker=path.join(dir,'service-worker.js');let sw=fs.readFileSync(worker,'utf8');const assets=JSON.parse(sw.match(/const assets = (\[[\s\S]*?\])\.map\(/)[1]),hashes={};
 for(const asset of assets){if(!asset.startsWith('./')||asset.split('/').includes('..'))throw Error('Invalid resource path');const name=asset.slice(2),data=fs.readFileSync(path.join(dir,name||'index.html'));hashes[name]={size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}}
 if(Object.keys(hashes).length!==assets.length)throw Error('Duplicate resource path');sw=sw.replace(/const RELEASE_HASHES = \{[^\n]*\};/,'const RELEASE_HASHES = '+JSON.stringify(hashes)+';');fs.writeFileSync(worker,sw);return hashes}
fs.cpSync(stage1,stage2,{recursive:true,errorOnExist:true});const releaseHashes=prepare(stage2,target);
fs.cpSync(stage2,recovery,{recursive:true,errorOnExist:true});fs.cpSync(path.join(stage1,'releases',old),path.join(recovery,'releases',back),{recursive:true,errorOnExist:true});writeVersion(path.join(recovery,'releases',back),`${sourceApp}-recovery.${targetN+1}`,back);const recoveryHashes=prepare(recovery,back);
fs.writeFileSync(path.join(out,'release-manifest.json'),JSON.stringify({source:{app:sourceApp,cache:sourceCache,bank:sourceBank},target:{app,cache,bank,assets:releaseHashes},recovery:{app:`${sourceApp}-recovery.${targetN+1}`,cache:`grade7-math-${back}`,bank,assets:recoveryHashes}},null,2)+'\n');
fs.writeFileSync(path.join(out,'RECOVERY.md'),`# DB4 recovery preparation\n\nRecovery cache: grade7-math-${back}. Preserve DB4 and generation fencing. Do not publish directly: validate upgrade, restored data and offline behavior, obtain independent review and authorization.\n`);
console.log(`Prepared LOCAL ONLY ${target} in two stages and DB4-compatible ${back} recovery, SHA-256 entries: ${Object.keys(releaseHashes).length}`);

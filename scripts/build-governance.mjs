import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'development-source');
if(process.argv.length!==3)throw Error('Usage: node scripts/build-governance.mjs <new-output-directory>');
const output=path.resolve(process.argv[2]);
if(output===root||output.startsWith(root+path.sep))throw Error('Output must be outside the repository');
if(fs.existsSync(output))throw Error('Output already exists; refusing to overwrite');
fs.mkdirSync(output,{recursive:true});
fs.cpSync(path.join(source,'entry'),output,{recursive:true,errorOnExist:true});
fs.mkdirSync(path.join(output,'releases'),{recursive:true});
const versionSource=fs.readFileSync(path.join(source,'assets','js','version.js'),'utf8');
const release=versionSource.match(/cacheVersion:\s*['"]grade7-math-(v\d+)['"]/)?.[1];
if(!release)throw Error('Missing valid release cache version');
fs.cpSync(path.join(source,'assets'),path.join(output,'releases',release),{recursive:true,errorOnExist:true});
const workerPath=path.join(output,'service-worker.js');let sw=fs.readFileSync(workerPath,'utf8');
const match=sw.match(/const RELEASE_HASHES = (\{[^\n]*\});/);
if(!match)throw Error('Missing embedded release hash manifest');
const assetList=sw.match(/const assets = (\[[\s\S]*?\])\.map\(/);
if(!assetList)throw Error('Missing static asset list');
const assets=JSON.parse(assetList[1]),actual={};
for(const asset of assets){
 if(!asset.startsWith('./'))throw Error('Invalid asset path: '+asset);
 const name=asset.slice(2);if(name.split('/').includes('..'))throw Error('Invalid asset path: '+asset);
 const bytes=fs.readFileSync(path.join(output,name||'index.html'));
 actual[name]={size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
}
if(Object.keys(actual).length!==assets.length)throw Error('Duplicate static asset');
sw=sw.replace(match[0],'const RELEASE_HASHES = '+JSON.stringify(actual)+';');
fs.writeFileSync(workerPath,sw);
console.log('Generated release asset hashes:',Object.keys(actual).length);
console.log('Generated manifest SHA256:',crypto.createHash('sha256').update(JSON.stringify(actual)).digest('hex'));

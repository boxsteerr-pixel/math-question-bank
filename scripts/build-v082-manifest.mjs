import fs from 'node:fs';import crypto from 'node:crypto';import path from 'node:path';
const file='docs/service-worker.js';let sw=fs.readFileSync(file,'utf8');
const entries=[...sw.matchAll(/^\s*"(\.\/[^"]*)"[,]?$/gm)].map(m=>m[1].slice(2));
const hashes={};for(const entry of entries){const local=entry===''?'index.html':entry;const data=fs.readFileSync(path.join('docs',local));hashes[entry]={size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}}
if(!entries.includes('')||entries.length!==104)throw Error('Unexpected manifest '+entries.length);
sw=sw.replace(/const RELEASE_HASHES = .*;\n/,'');
sw=sw.replace("const assetSet = new Set(assets);",'const RELEASE_HASHES = '+JSON.stringify(hashes)+';\nconst assetSet = new Set(assets);');
fs.writeFileSync(file,sw);
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
const root=process.cwd(),base='918f5d24bf97a9ddf4ef7611983fe2b8b1b2472b',dir=fs.mkdtempSync(path.join(os.tmpdir(),'math-history-'));
const git=spawnSync('git',['-c',`safe.directory=${root.replaceAll('\\','/')}`,'-c','core.autocrlf=false','archive','--format=zip',base],{maxBuffer:128*1024*1024});if(git.status!==0)throw Error(git.stderr.toString());
const zip=path.join(dir,'snapshot.zip');fs.writeFileSync(zip,git.stdout);const unpack=spawnSync('python',['-m','zipfile','-e',zip,dir],{stdio:'inherit'});if(unpack.status!==0)throw Error('Historical archive extraction failed');
const browserTest=path.join(dir,'tests/pwa-release-browser.mjs');let script=fs.readFileSync(browserTest,'utf8');
const original="await freshPage.goto(origin+'/');await freshPage.locator('#start').waitFor();";
const stable="await freshPage.goto(origin+'/');await freshPage.evaluate(()=>navigator.serviceWorker.ready);await freshPage.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await freshPage.waitForLoadState('load');await freshPage.locator('#start').waitFor();";
if(script.split(original).length!==2)throw Error('Historical browser fixture does not match expected version');
fs.writeFileSync(browserTest,script.replace(original,stable));
const commands=process.argv.includes('--browser-only')?['node tests/pwa-release-browser.mjs']:JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8')).scripts.test.split(' && ');
console.log('Historical test snapshot',base,'in',dir,'commands',commands.length);
for(const command of commands){const args=command.split(' ');if(args.shift()!=='node')throw Error('Unexpected historical command: '+command);console.log('\n>>>',command);const r=spawnSync(process.execPath,args,{cwd:dir,stdio:'inherit',env:{...process.env,GIT_DIR:path.join(root,'.git'),GIT_WORK_TREE:dir,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'safe.directory',GIT_CONFIG_VALUE_0:dir.replaceAll('\\','/')}});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)}
console.log('PASS historical suite in matching 368-question source snapshot');

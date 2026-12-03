import {execFileSync} from 'node:child_process';import path from 'node:path';
const base='3b6dc0271a720c3305b8ab03d18c4d2848e9deb8';
const git=(...args)=>execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,...args],{encoding:'utf8'}).trim();
const changed=git('diff','--name-only',base,'--','docs/releases');
const untracked=git('ls-files','--others','--','docs/releases');
if(changed||untracked)throw Error('Historical release snapshots differ from baseline:\n'+changed+'\n'+untracked);
console.log('PASS historical release tree unchanged from',base);

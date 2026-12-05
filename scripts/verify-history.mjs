// Historical release snapshot protection: every release directory that existed at the
// official baseline commit must stay byte-identical; additions of NEW candidate release
// directories are covered by the rest of the governance suite, not treated as tampering.
import {execFileSync} from 'node:child_process';
const base='d588c4e73dd997be141d87d6682764db934eac96';
const git=(...args)=>execFileSync('git',['-c',`safe.directory=${process.cwd().replaceAll('\\','/')}`,...args],{encoding:'utf8'}).trim();
const frozen=git('ls-tree','--name-only',base,'docs/releases/').split('\n').filter(Boolean);
const changed=git('diff','--name-only',base,'--','docs/releases').split('\n').filter(Boolean)
  .filter(f=>frozen.some(dir=>f===dir||f.startsWith(dir+'/')));
const untracked=git('ls-files','--others','--','docs/releases').split('\n').filter(Boolean)
  .filter(f=>frozen.some(dir=>f===dir||f.startsWith(dir+'/')));
if(changed.length||untracked.length)throw Error('Historical release snapshots differ from baseline:\n'+changed.join('\n')+'\n'+untracked.join('\n'));
console.log('PASS historical release tree unchanged from',base,'(',frozen.length,'frozen release dirs )');

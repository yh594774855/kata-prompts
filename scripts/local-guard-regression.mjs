// SPDX-License-Identifier: AGPL-3.0-or-later
// Defensive regression only: in-process Worker, temporary synthetic KV, no live target.
import {spawnSync} from 'node:child_process';
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
if(process.argv.length>2)throw new Error('Local fixture mode only. No target arguments accepted.');
const js=readdirSync('worker/src').filter(f=>f.endsWith('.mjs'));
for(const f of js){const s=readFileSync('worker/src/'+f,'utf8');assert.ok(!/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\s*\(/.test(s),'unsafe HTML sink in '+f);}
console.log('PASS static: no dynamic HTML assignment sinks');
const a=spawnSync(process.execPath,['scripts/build.mjs','--dir','test/fixtures/lib','--out','dist'],{stdio:'inherit'});
if(a.status!==0)process.exit(1);
const paths=readdirSync('test').filter(f=>f.endsWith('.test.mjs')&&!['render.test.mjs'].includes(f)).map(f=>'test/'+f);
const b=spawnSync(process.execPath,['--test',...paths],{stdio:'inherit'});
process.exitCode=b.status??1;

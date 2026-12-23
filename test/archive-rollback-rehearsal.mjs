// SPDX-License-Identifier: AGPL-3.0-or-later
// Local, synthetic only. Run from the current tree after building both trees' test fixtures.
// Argument: absolute on-disk path to the baseline 678b946 worker/src/index.mjs.
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import current from '../worker/src/index.mjs';
import { archiveKV } from './archive-fixture.mjs';

const folder=process.argv[2];
assert.ok(isAbsolute(folder||''),'pass the reviewed local baseline entry point');
const legacy=(await import(pathToFileURL(folder).href)).default;
const origin='https://kata.example', pw='local-rehearsal-only';
const salt=randomBytes(16);
const key=randomBytes(32).toString('hex');
const p='pbkdf2$10000$'+salt.toString('base64')+'$'+pbkdf2Sync(pw,salt,10000,32,'sha256').toString('base64');
const allowed={limit:async()=>({success:true})};
const fixture=FORUM=>({FORUM,FORUM_PW:p,FORUM_SESSION_KEY:key,RL:allowed,RL_WRITE:allowed});
const old={slug:'notes',title:'Synthetic original',body:'Before change',version:1,updated:'2026-12-01T12:00:00.000Z'};
const tomb={...old,version:2,deletedAt:'2026-12-02T12:00:00.000Z'};
const previous=archiveKV({docs:['notes'],'d:notes':old});
const restored=archiveKV({docs:['notes'],'d:notes':tomb,'h:notes:000001':old,
  'i:notes':[{slug:'notes',title:old.title,version:1,updated:old.updated,space:'forum',size:old.body.length}]});
async function run(worker,kv){
  const env=fixture(kv);
  const api=(path,h={},body)=>worker.fetch(new Request(origin+'/api/forum'+path,{method:body?'POST':'GET',
    headers:{'CF-Connecting-IP':'192.0.2.42',Origin:origin,'X-Kata':'1','Content-Type':'application/json',...h},
    body:body?JSON.stringify(body):undefined}),env);
  const login=await api('/login',{}, {password:pw});
  assert.equal(login.status,200);
  const session={Cookie:login.headers.get('Set-Cookie').split(';')[0]};
  const read=await api('/doc?slug=notes',session);
  return {status:read.status,body:await read.json()};
}
const newer=await run(current,restored);
assert.equal(newer.status,404);
const paired=await run(legacy,previous);
assert.equal(paired.status,200);assert.deepEqual(paired.body,old);
// Prove why a runtime-only rollback has to stay blocked, using only synthetic owner-authenticated reads.
const mismatched=await run(legacy,restored);
assert.equal(mismatched.status,200);
assert.equal(mismatched.body.version,2);
assert.equal(mismatched.body.deletedAt,tomb.deletedAt);
assert.deepEqual(await restored.get('h:notes:000001','json'),old);
assert.deepEqual(await previous.get('d:notes','json'),old);
assert.equal(previous.stats.operations.concat(restored.stats.operations).filter(x=>/^(?:d:|h:|i:|docs$)/.test(x.key)).length,0);
console.log('PASS local rollback rehearsal: current Worker hides V2 tombstone (404); pinned old Worker + separate pre-change KV returns exact v1; old Worker + V2 KV exposes tombstone to owner (200, incompatible). Zero business-data writes.');

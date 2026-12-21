// SPDX-License-Identifier: AGPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import worker from '../worker/src/index.mjs';
import { archiveScheduled } from '../worker/src/archive-routes.mjs';
import { startSession } from '../worker/src/guard.mjs';
import { archiveKV, versionedFixture } from './archive-fixture.mjs';

const origin='https://kata.example';
const freq={limit:async()=>({success:true})};
const creds=FORUM=>({FORUM,FORUM_PW:'fixture-only',FORUM_SESSION_KEY:randomBytes(32).toString('hex'),
  ADMIN_TOKEN:randomBytes(32).toString('hex'),RL:freq,RL_WRITE:freq});
function call(env,path,input=null,extra={}) {
  const headers=new Headers(input?{'Content-Type':'application/json','X-Kata':'1',Origin:origin}:{});
  for(const [key,value] of Object.entries(extra))headers.set(key,value);
  return worker.fetch(new Request(origin+path,{method:input?'POST':'GET',headers,body:input?JSON.stringify(input):undefined}),env);
}
test('real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker',async()=>{
  const arch='/api/forum/archive/', admin='/api/kb/archive/';
  const day=new Date().toISOString().slice(0,10);let now=Date.parse(day+'T12:00:00.000Z');
  const src=archiveKV(versionedFixture(2),{now:()=>now});const original=creds(src);
  const env={...original,ARCHIVE_CRON_MODE:'yes'};
  const cookie=(await startSession(env)).split(';')[0];
  assert.equal((await call(env,arch+'days')).status,401);
  assert.equal((await call(env,admin+'days')).status,401);
  assert.equal((await call(env,arch+'manifest?date=invalid',null,{Cookie:cookie})).status,400);
  assert.equal((await call(env,arch+'start',{date:day},{Cookie:(await startSession(env,Math.floor(Date.now()/1000)-360)).split(';')[0]})).status,428);
  assert.equal((await call(env,arch+'snapshot',{}, {Cookie:cookie})).status,409);
  for(let i=0;i<10;i++){await worker.scheduled({scheduledTime:now},env);now+=1200;}
  const authorization={Authorization:'Bearer '+env.ADMIN_TOKEN};
  const m=await call(env,admin+'manifest?date='+day,null,authorization);
  assert.equal(m.status,200);
  assert.equal(m.headers.get('Access-Control-Allow-Origin'),null);
  const manifest=await m.json();
  assert.equal(manifest.records,3);
  const chunk=await call(env,admin+'chunk?date='+day+'&index=0',null,authorization);
  const raw=await chunk.text();
  assert.equal(chunk.status,200);
  assert.equal(JSON.parse(raw).records.length,3);
  const ordinary=await call(env,arch+'start',{manifest},{Cookie:cookie});
  assert.equal(ordinary.status,403);

  const dst=archiveKV({}, {now:()=>now});
  const d={...creds(dst),ARCHIVE_RESTORE_ISOLATED:'yes',ARCHIVE_RESTORE_DAILY_ALLOWANCE:'150'};
  const owner={Cookie:(await startSession(d)).split(';')[0]};
  assert.equal((await call(d,'/api/forum/create',{slug:'example',title:'Fixture'},owner)).status,409);
  assert.equal((await call(d,arch+'start',{manifest},{...owner,Origin:'https://other.example'})).status,403);
  const started=await call(d,arch+'start',{manifest},owner);
  const state=await started.json();
  assert.equal(started.status,200);
  assert.equal(state.job.stage,'upload');
  const early=await call(d,arch+'action',{id:state.job.id,op:'begin'},owner);
  assert.equal((await early.json()).job.stage,'upload');
  const job=await call(d,arch+'job',null,owner);
  assert.equal((await job.json()).enabled,true);
});

test('terminally failed prior capture never blocks a newer day from reaching a ready manifest',async()=>{
  const old='2026-12-20', current='2026-12-21';
  let now=Date.parse(old+'T06:00:00Z');
  const seed=versionedFixture(110);
  const kv=archiveKV(seed,{now:()=>now,strict:true,pageSize:37});
  const env={...creds(kv),ARCHIVE_CRON_MODE:'yes'};
  assert.equal((await archiveScheduled(env,now)).status,'pending');
  now+=1200;
  const liveVersion=JSON.parse(await kv.get('d:notes'));
  await kv.put('i:notes',JSON.stringify([...(JSON.parse(await kv.get('i:notes'))),{version:liveVersion.version-1}].slice(0,20)));
  now=Date.parse(current+'T06:00:00Z');
  const previous=await archiveScheduled(env,now);
  assert.equal(previous.status,'failed');
  assert.equal(previous.date,old);
  let result;
  for(let step=0;step<50;step++){
    now+=1200;result=await archiveScheduled(env,now);
    assert.equal(result.date,current);
    if(result.status==='ready')break;
  }
  assert.equal(result.status,'ready');
  assert.equal(result.records,111);
});

// SPDX-License-Identifier: AGPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveKV, versionedFixture } from './archive-fixture.mjs';
import { archiveScheduled } from '../worker/src/archive-routes.mjs';
import { snapshotChunk } from '../worker/src/archive-snapshot.mjs';
import { startRestore,uploadRestore,actRestore,restoreCron } from '../worker/src/archive-restore.mjs';

const DAY=86_400_000, FIRST=Date.parse('2026-12-18T12:00:00Z');
const day=n=>new Date(n).toISOString().slice(0,10);
const advance=c=>c.n+=1300;
const tomorrow=c=>c.n=(Math.floor(c.n/DAY)+1)*DAY+3600000;
const sourceEnv=FORUM=>({FORUM,ARCHIVE_CRON_MODE:'yes'});
const restoreEnv=FORUM=>({FORUM,ARCHIVE_RESTORE_ISOLATED:'yes',ARCHIVE_RESTORE_DAILY_ALLOWANCE:'700',ARCHIVE_RESTORE_AUTORUN:'yes'});
function sharedAccount(clock){
  const all=new Map();
  function wrap(kv,kind) {
    const annotate={...kv};const meter=()=> {
      const stamp=day(clock.n);
      if(!all.has(stamp))all.set(stamp,{writes:0,lists:0,sourceWrites:0,sourceLists:0,restoreWrites:0,restoreLists:0});
      return all.get(stamp);
    };
    for(const [method,type] of [['put','writes'],['list','lists']]){
      annotate[method]=async (...a)=>{
        const row=meter(),label=kind+type[0].toUpperCase()+type.slice(1);
        if(row[type]>=1000)throw Object.assign(new Error('synthetic shared daily limit'),{status:429});
        row[type]++;row[label]++;
        return kv[method](...a);
      };
    }
    return annotate;
  }
  return {all,wrap};
}
async function capture(source,clock){
  const captureDate=day(clock.n);
  let holds=0;
  for(let step=0;step<2000;step++){
    const next=await archiveScheduled(source,advance(clock));
    if(next?.status==='quota'){holds++;tomorrow(clock);}
    if(next?.status==='ready')return {next,holds,captureDate};
  }
  assert.fail('no complete snapshot');
}
test('8,000 histories with archive and restore sharing synthetic Free account through UTC rollover',async()=>{
  const clock={n:FIRST}, account=sharedAccount(clock);
  const seed=versionedFixture(8000);
  seed['d:notes']={...seed['d:notes'],deletedAt:'2026-12-17T14:00:00.000Z'};
  const source=sourceEnv(account.wrap(archiveKV(seed,{now:()=>clock.n,strict:true,pageSize:23}),'source'));
  const {next:manifest,holds,captureDate}=await capture(source,clock);
  assert.equal(manifest.records,8001);assert.equal(manifest.date,captureDate);assert.ok(holds>=1);
  const chunks=[];
  for(const {index} of manifest.chunks)chunks.push(await snapshotChunk(source.FORUM,captureDate,index));
  const dst=restoreEnv(account.wrap(archiveKV({}, {now:()=>clock.n,strict:true,pageSize:24}),'restore'));
  let {job}=await startRestore(dst,{manifest},advance(clock));
  let pauses=0,peak=0;
  for(const [index,chunk] of chunks.entries()){
    for(let tries=0;tries<30;tries++){
      const result=await uploadRestore(dst,{id:job.id,index,chunk},advance(clock));
      job=result.job;
      if(!job.quotaDay)break;
      pauses++;tomorrow(clock);
    }
  }
  for(let step=0;step<3000&&job.stage!=='complete';step++){
    const before=dst.FORUM.stats.reads+dst.FORUM.stats.lists+dst.FORUM.stats.attempts;
    const tick=advance(clock);
    // Another source task advances simultaneously against the same synthetic account caps.
    await archiveScheduled(source,tick);
    const result=job.stage==='ready'?await actRestore(dst,{id:job.id,op:'begin'},tick):await restoreCron(dst,tick);
    if(result)job=result.job;
    const after=dst.FORUM.stats.reads+dst.FORUM.stats.lists+dst.FORUM.stats.attempts;
    peak=Math.max(peak,after-before);
    assert.ok(after-before<250);
    if(job.quotaDay){pauses++;tomorrow(clock);}
  }
  assert.equal(job.stage,'complete');
  assert.equal(job.receipt.history,8000);assert.equal(job.receipt.records,8001);
  for(const [k,v] of Object.entries(seed))if(k.startsWith('d:')||k.startsWith('h:'))assert.deepEqual(await dst.FORUM.get(k,'json'),v,k);
  const perDay=[...account.all.values()];
  assert.ok(perDay.every(x=>x.writes<=948&&x.lists<=810&&x.sourceWrites<=240&&x.restoreLists<=450));
  console.log(JSON.stringify({history:8000,chunks:manifest.chunks.length,sourcePauses:holds,restorePauses:pauses,
    days:perDay.length,combinedMaxWrites:Math.max(...perDay.map(x=>x.writes)),combinedMaxLists:Math.max(...perDay.map(x=>x.lists)),restorePeakOperations:peak,
    tombstoneRestored:true}));
});

test('inventory rejects an exhausted list reservation without issuing a single list; follows next UTC day',async()=>{
  const clock={n:FIRST}, src=sourceEnv(archiveKV(versionedFixture(2),{now:()=>clock.n,strict:true,pageSize:2}));
  const {next:manifest,captureDate}=await capture(src,clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true,pageSize:2}), env=restoreEnv(kv);
  let {job}=await startRestore(env,{manifest},advance(clock));
  const chunk=await snapshotChunk(src.FORUM,captureDate,0);
  ({job}=await uploadRestore(env,{id:job.id,index:0,chunk},advance(clock)));
  const next=async()=>{({job}=await restoreCron(env,advance(clock)));};
  for(let i=0;i<10&&job.stage!=='ready';i++)await next();
  ({job}=await actRestore(env,{id:job.id,op:'begin'},advance(clock)));
  for(let i=0;i<20&&job.stage!=='inventory';i++)await next();
  assert.equal(job.stage,'inventory');
  const storage='restore2:budget:'+day(clock.n);
  const row=kv.map.get(storage);
  kv.map.set(storage,{...row,value:JSON.stringify({...JSON.parse(row.value),lists:449})});
  const lists=kv.stats.lists;
  await next();
  assert.equal(job.quotaKind,'lists');assert.equal(job.receipt,undefined);assert.equal(kv.stats.lists,lists);
  tomorrow(clock);
  for(let i=0;i<25&&job.stage!=='complete';i++)await next();
  assert.equal(job.receipt.records,3);
});

test('stale UTC execution clock does not start new source or destination writes',async()=>{
  const clock={n:FIRST}, src=sourceEnv(archiveKV(versionedFixture(0),{now:()=>clock.n,strict:true}));
  const k=src.FORUM, held=await archiveScheduled(src,clock.n,()=>clock.n+DAY);
  assert.equal(held.status,'quota');assert.equal(k.writes,0);
  const {next:manifest}=await capture(src,clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true}), env=restoreEnv(kv);
  await assert.rejects(startRestore(env,{manifest},clock.n,()=>clock.n+DAY),e=>e.code==='archive_quota_wait');
  assert.equal(kv.writes,0);assert.equal(kv.stats.lists,0);
});

test('successful source reservation before UTC rollover cannot publish a subsequent dated snapshot',async()=>{
  const logical=FIRST, clock={n:logical};
  const kv=archiveKV(versionedFixture(1),{now:()=>clock.n,strict:true});
  const write=kv.put.bind(kv);
  let changedDay=false;
  kv.put=async (key,value,options)=>{
    await write(key,value,options);
    if(!changedDay&&key.startsWith('archive2:source-budget:')){changedDay=true;clock.n+=DAY;}
  };
  const response=await archiveScheduled(sourceEnv(kv),logical,()=>clock.n);
  assert.equal(response.status,'quota');
  assert.equal(kv.stats.writes,1,'only the conservative old-day reservation was written');
  assert.equal(await kv.get('bak2:'+day(logical)+':manifest'),null);
  assert.equal(await kv.get('bak2:'+day(logical)+':state'),null);
  assert.equal(await kv.get('bak2:'+day(logical)+':failed'),null);
  const next=await capture(sourceEnv(kv),clock);
  assert.equal(next.next.records,2);
});

test('storage provider 429 on the list call preserves inventory checkpoint and receipt stays absent',async()=>{
  const clock={n:FIRST}, src=sourceEnv(archiveKV(versionedFixture(2),{now:()=>clock.n,strict:true}));
  const {next:manifest,captureDate}=await capture(src,clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true}), env=restoreEnv(kv);
  let {job}=await startRestore(env,{manifest},advance(clock));
  ({job}=await uploadRestore(env,{id:job.id,index:0,chunk:await snapshotChunk(src.FORUM,captureDate,0)},advance(clock)));
  const next=async()=>{({job}=await restoreCron(env,advance(clock)));};
  for(let i=0;i<10&&job.stage!=='ready';i++)await next();
  ({job}=await actRestore(env,{id:job.id,op:'begin'},advance(clock)));
  for(let i=0;i<20&&job.stage!=='inventory';i++)await next();
  assert.equal(job.stage,'inventory');
  const before=await kv.get('restore2:job');
  const original=kv.list.bind(kv);
  kv.list=async ()=>{throw Object.assign(new Error('storage response'),{status:429});};
  await next();assert.equal(job.quotaKind,'lists');assert.equal(job.receipt,undefined);
  assert.equal(await kv.get('restore2:job'),before);
  kv.list=original;tomorrow(clock);
  for(let i=0;i<25&&job.stage!=='complete';i++)await next();
  assert.equal(job.receipt.history,2);
});

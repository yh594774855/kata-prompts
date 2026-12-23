// SPDX-License-Identifier: AGPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveKV,versionedFixture } from './archive-fixture.mjs';
import { snapshotStep,snapshotChunk } from '../worker/src/archive-snapshot.mjs';
import { startRestore,uploadRestore,actRestore,restoreCron } from '../worker/src/archive-restore.mjs';
import { sha256hex } from '../worker/src/store.mjs';

const DAY=86400000;
const ISO_DAY='2026-12-18';
const FIRST=Date.parse(ISO_DAY+'T01:00:00.000Z');
const auth=FORUM=>({FORUM,ARCHIVE_RESTORE_ISOLATED:'yes',ARCHIVE_RESTORE_DAILY_ALLOWANCE:'650'});
const relevant=k=>/^(?:d:|h:|a:|p:|auditlog$)/.test(k);
function checker(kv,source){
  const n=[...kv.map.keys()].filter(relevant).length;
  assert.equal(n,Object.keys(source).filter(relevant).length);
  for(const [key,value] of Object.entries(source))if(relevant(key))assert.deepEqual(JSON.parse(kv.map.get(key).value),value,key);
}
async function exportFixture(seed,clock,day=ISO_DAY) {
  const source=archiveKV(seed,{now:()=>clock.n, strict:true,pageSize:37,dailyBudget:900});
  let m,requests=0;
  while(requests++<1000){
    const before=source.writes;
    m=await snapshotStep(source,day,clock.n);clock.n+=1200;
    assert.ok(source.writes-before<=2);
    if(m.status==='ready')break;
  }
  assert.equal(m.status,'ready');
  return {source,manifest:m,requests};
}
function day(n){return new Date(n).toISOString().slice(0,10);}
function nextDay(clock){clock.n=Math.floor(clock.n/DAY)*DAY+DAY+3600000;}
async function advance(env,job,clock,until,trace) {
  let count=0;
  while(job.stage!==until&&count++<10000){
    clock.n+=1200;const before=env.FORUM.stats.attempts;
    const beforeIO=env.FORUM.stats.reads+env.FORUM.stats.lists+before;
    const x=env.ARCHIVE_RESTORE_AUTORUN==='yes'?await restoreCron(env,clock.n):await actRestore(env,{id:job.id,op:'next'},clock.n);
    const applied=env.FORUM.stats.attempts-before;
    trace.max=Math.max(trace.max,applied);
    const io=env.FORUM.stats.reads+env.FORUM.stats.lists+env.FORUM.stats.attempts-beforeIO;
    trace.maxIO=Math.max(trace.maxIO||0,io);
    assert.ok(io<250,'bounded readback and listing budget');
    assert.ok(applied<=150);
    job=x.job;
    if(job.detail==='archive_quota_wait'){trace.stops++; nextDay(clock);}
  }
  assert.equal(job.stage,until);
  return job;
}

test('2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources',async()=>{
  const seed=versionedFixture(2000);
  const clock={n:FIRST};
  let failAfterData=false;
  const {source,manifest,requests}=await exportFixture(seed,clock);
  assert.equal(manifest.records,2001);
  const raw=[];
  for(let i=0;i<manifest.chunks.length;i++)raw.push(await snapshotChunk(source,ISO_DAY,i));
  const file=[JSON.stringify(manifest),...raw].join('\n')+'\n';
  // Parse the real documented .katabak interchange, including every manifest and raw chunk.
  const [head,...chunks]=file.trimEnd().split('\n');
  let priorProof;
  for(const mode of ['file','snapshot']){
    clock.n=FIRST+3600000;
    const trace={stops:0,max:0};
    const inject=({key})=>{ if(!failAfterData||key!=='restore2:job')return false;failAfterData=false;return true; };
    let stash={};
    if(mode==='snapshot')for(const [k,v] of source.map)if(k.startsWith('bak2:'))stash[k]=v.value;
    const isolated=archiveKV(stash,{now:()=>clock.n,strict:true,pageSize:37,dailyBudget:650,failWrite:inject});
    const env=auth(isolated);
    let {job}=await startRestore(env,mode==='file'?{manifest:JSON.parse(head)}:{date:ISO_DAY},clock.n);
    if(mode==='file')for(const [index,chunk] of chunks.entries()){
      clock.n+=1200;({job}=await uploadRestore(env,{id:job.id,index,chunk},clock.n));
      const w=isolated.writes;
      await uploadRestore(env,{id:job.id,index,chunk},clock.n);
      assert.equal(isolated.writes,w);
    }
    job=await advance(env,job,clock,'ready',trace);
    assert.equal([...isolated.map.keys()].filter(relevant).length,0,'all preflight completed with no library records changed');
    clock.n+=1200;({job}=await actRestore(env,{id:job.id,op:'begin'},clock.n));
    clock.n+=1200;({job}=await actRestore(env,{id:job.id,op:'pause'},clock.n));
    const w=isolated.writes;
    await actRestore(env,{id:job.id,op:'next'},clock.n);
    assert.equal(isolated.writes,w);
    clock.n+=1200;({job}=await actRestore(env,{id:job.id,op:'continue'},clock.n));

    clock.n+=1200;
    failAfterData=true;
    await assert.rejects(actRestore(env,{id:job.id,op:'next'},clock.n),e=>e.code==='archive_write_retry');
    const actualBefore=isolated.stats.operations.filter(e=>e.ok&&relevant(e.key)).length;
    assert.ok(actualBefore>0,'journal failure injected after data mutation');
    clock.n+=1200;
    env.ARCHIVE_RESTORE_AUTORUN='yes';
    ({job}=await restoreCron(env,clock.n));
    assert.equal(isolated.stats.operations.filter(e=>e.ok&&relevant(e.key)).length,actualBefore,'identical retry does not repeat data writes');
    job=await advance(env,job,clock,'complete',trace);
    assert.ok(trace.stops>0);
    assert.equal(job.receipt?.records,2001);
    assert.equal(job.receipt.history,2000);
    if(priorProof)assert.equal(priorProof,job.receipt.normalizedDigest);
    priorProof=job.receipt.normalizedDigest;
    checker(isolated,seed);
    assert.deepEqual(JSON.parse(await isolated.get('i:notes')).map(x=>x.version),Array.from({length:500},(_,i)=>2000-i));
    assert.equal(isolated.stats.operations.filter(e=>e.ok&&relevant(e.key)).length,2001);
    const again=isolated.writes;await actRestore(env,{id:job.id,op:'next'},clock.n);assert.equal(isolated.writes,again);
    console.log(JSON.stringify({mode,records:manifest.records,archiveBytes:file.length,chunks:raw.length,exportRequests:requests,
      restoredHistory:2000,exactContentRows:2001,maxObservedWritesPerAdvance:trace.max,maxObservedOperationsPerAdvance:trace.maxIO,taskBudgetPauses:trace.stops,lastUTC:day(clock.n),writes:isolated.writes}));
  }
});

test('missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled',async()=>{
  const clock={n:FIRST};
  const {source,manifest}=await exportFixture(versionedFixture(100),clock);
  const good=await snapshotChunk(source,ISO_DAY,0);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true});
  await assert.rejects(startRestore({FORUM:kv},{manifest},clock.n),e=>e.status===403);
  const env=auth(kv);
  const {job}=await startRestore(env,{manifest},clock.n);
  clock.n+=1200;
  await assert.rejects(uploadRestore(env,{id:job.id,index:0,chunk:good+' '},clock.n),e=>e.code==='archive_chunk_integrity');
  assert.equal([...kv.map.keys()].filter(relevant).length,0);
  for(let i=0;i<manifest.chunks.length;i++){
    clock.n+=1200;await uploadRestore(env,{id:job.id,index:i,chunk:await snapshotChunk(source,ISO_DAY,i)},clock.n);
  }
  kv.map.delete('restore2:'+job.id+':chunk:0');
  clock.n+=1200;
  await assert.rejects(actRestore(env,{id:job.id,op:'next'},clock.n),e=>e.code==='archive_chunk_integrity');
  assert.equal([...kv.map.keys()].filter(relevant).length,0);
});

test('duplicate and orphan versions fail preflight without writes to the destination library',async()=>{
  const docs=versionedFixture(1);
  for(const rows of [
    [['d:notes',docs['d:notes']],['d:notes',docs['d:notes']]],
    [['h:notes:000001',docs['h:notes:000001']]],
  ]){
    const clock={n:FIRST};const kv=archiveKV({}, {now:()=>clock.n,strict:true});const env=auth(kv);
    const raw=JSON.stringify({format:'kata-forum-backup-part-v2',date:ISO_DAY,index:0,records:rows});
    const bytes=new TextEncoder().encode(raw).length;
    const manifest={format:'kata-forum-backup-manifest-v2',date:ISO_DAY,status:'ready',records:rows.length,bytes,
      startedAt:new Date(clock.n).toISOString(),completedAt:new Date(clock.n).toISOString(),
      chunks:[{index:0,records:rows.length,bytes,sha256:await sha256hex(raw)}]};
    const {job}=await startRestore(env,{manifest},clock.n);
    clock.n+=1200;await uploadRestore(env,{id:job.id,index:0,chunk:raw},clock.n);
    clock.n+=1200;
    await assert.rejects(actRestore(env,{id:job.id,op:'next'},clock.n),
      e=>['archive_duplicate_record','archive_history_parent_invalid'].includes(e.code));
    assert.equal([...kv.map.keys()].filter(relevant).length,0);
  }
});

test('a verified dated snapshot is pinned for paused recovery even after original keys expire',async()=>{
  const clock={n:FIRST}, seed=versionedFixture(5);
  const {source,manifest}=await exportFixture(seed,clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true});
  for(const [key,value] of source.map)if(key.startsWith('bak2:'))kv.map.set(key,{...value});
  const env=auth(kv),trace={stops:0,max:0};
  let {job}=await startRestore(env,{date:ISO_DAY},clock.n);
  job=await advance(env,job,clock,'ready',trace);
  assert.equal(manifest.records,6);
  assert.equal([...kv.map.keys()].filter(relevant).length,0);
  clock.n+=15*DAY;
  assert.equal(await kv.get('bak2:'+ISO_DAY+':manifest'),null);
  ({job}=await actRestore(env,{id:job.id,op:'begin'},clock.n));
  await advance(env,job,clock,'complete',trace);
  checker(kv,seed);
});

test('owner can abandon only a pre-mutation job and reopen the same source in a fresh job',async()=>{
  const clock={n:FIRST};
  const {manifest}=await exportFixture(versionedFixture(1),clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true});
  const env=auth(kv);
  const {job}=await startRestore(env,{manifest},clock.n);
  clock.n+=1200;
  const halted=await actRestore(env,{id:job.id,op:'abandon'},clock.n);
  assert.equal(halted.job.stage,'abandoned');
  assert.equal([...kv.map.keys()].filter(relevant).length,0);
  clock.n+=1200;
  const next=await startRestore(env,{manifest},clock.n);
  assert.equal(next.job.stage,'upload');
  assert.notEqual(next.job.id,job.id);
});

test('a missing docs index is not sufficient evidence of an empty isolated destination',async()=>{
  const clock={n:FIRST};
  const {manifest}=await exportFixture(versionedFixture(2),clock);
  const kv=archiveKV({'d:notes':versionedFixture(1)['d:notes']},{now:()=>clock.n,strict:true});
  await assert.rejects(startRestore(auth(kv),{manifest},clock.n),e=>e.code==='archive_destination_not_empty');
  assert.equal(kv.stats.operations.filter(op=>op.ok&&relevant(op.key)).length,0);
  assert.equal(await kv.get('restore2:job'),null);
});

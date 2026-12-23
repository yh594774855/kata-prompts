// SPDX-License-Identifier: AGPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveKV, versionedFixture } from './archive-fixture.mjs';
import { snapshotStep, snapshotChunk } from '../worker/src/archive-snapshot.mjs';
import { startRestore, uploadRestore, actRestore, restoreStatus } from '../worker/src/archive-restore.mjs';

const date='2026-12-19', stamp=date+'T12:00:00.000Z';
const archiveRow=k=>/^(?:d:|h:|a:|p:|i:|docs$|agents$|props$|auditlog$)/.test(k);
const contentWrites=kv=>kv.stats.operations.filter(x=>x.ok&&archiveRow(x.key)).length;
const delay=(clock)=>clock.n+=1300;
const setting=FORUM=>({FORUM,ARCHIVE_RESTORE_ISOLATED:'yes',ARCHIVE_RESTORE_DAILY_ALLOWANCE:'650'});
const old=versionedFixture(3);
const agent={id:'a1b2c3d4',name:'Sample agent',scopes:['read'],spaces:['kb'],created:stamp,revoked:false,hash:'fixture-hash-unused'};
const proposalKey='p:1797681600000:fixture';
const proposal={key:proposalKey,agent:agent.id,agentName:agent.name,slug:'notes',title:'Example',body:'Synthetic change',
  space:'kb',reason:'Synthetic rehearsal',baseVersion:4,created:stamp};
const seed={...old,'d:notes':{...old['d:notes'],deletedAt:stamp},['a:'+agent.id]:agent,agents:[agent.id],
  [proposalKey]:proposal,props:[proposalKey],auditlog:[{t:stamp,actor:'Owner',action:'save',detail:'Synthetic audit'}]};

async function makeArchive(clock){
  const source=archiveKV(seed,{now:()=>clock.n,strict:true,pageSize:3});
  let manifest;
  for(let i=0;i<40;i++){
    manifest=await snapshotStep(source,date,clock.n);delay(clock);
    if(manifest.status==='ready')break;
  }
  assert.equal(manifest.status,'ready');
  const blocks=[];
  for(const {index} of manifest.chunks)blocks.push(await snapshotChunk(source,date,index));
  return {source,manifest,blocks};
}
async function exercise(options={}) {
  const clock={n:Date.parse(stamp)}, {manifest,blocks}=await makeArchive(clock);
  const kv=archiveKV({}, {now:()=>clock.n,strict:true,pageSize:3,failWrite:options.failWrite});
  const env=setting(kv), create=()=>startRestore(env,{manifest},delay(clock));
  let {job}=await create();
  const act=async(op='next')=>(job=(await actRestore(env,{id:job.id,op},delay(clock))).job);
  const until=async stage=>{for(let i=0;job.stage!==stage&&i<60;i++)await act();
    const state=JSON.parse(await kv.get('restore2:job'));
    assert.equal(job.stage,stage,JSON.stringify({detail:job.detail, counts:state.verifyCounts, walk:state.walk,curr:state.walkCounts}));return job;};
  for(const [index,chunk] of blocks.entries())job=(await uploadRestore(env,{id:job.id,index,chunk},delay(clock))).job;
  await until('ready');
  assert.equal(contentWrites(kv),0);
  await act('begin');await until('verify');
  assert.equal(job.receipt,undefined);
  return {env,kv,job:()=>job,act,until,clock};
}

test('temporary missing readback never issues receipt and resumes without touching business keys',async()=>{
  const x=await exercise();
  const original=x.kv.get.bind(x.kv);let lag=true;
  x.kv.get=(k,o)=>lag&&k==='d:notes'?null:original(k,o);
  const writes=contentWrites(x.kv);
  const waiting=await x.act();
  assert.equal(waiting.stage,'verify');
  assert.equal(waiting.detail,'archive_verification_pending');
  assert.equal(waiting.receipt,undefined);
  assert.equal((await restoreStatus(x.env)).job.detail,'archive_verification_pending');
  lag=false;
  const done=await x.until('complete');
  assert.equal(contentWrites(x.kv),writes);
  assert.equal(done.receipt.records,7);
  assert.equal(done.receipt.history,3);
  assert.equal(done.receipt.revokedCredentials,1);
  assert.equal(done.receipt.proposals,1);
  assert.equal(done.receipt.auditRecord,true);
  assert.match(done.receipt.normalizedDigest,/^[0-9a-f]{64}$/);
  const restored=JSON.parse(await original('a:'+agent.id));
  assert.equal(restored.revoked,true);
  assert.equal(Object.hasOwn(restored,'hash'),false);
  assert.equal(JSON.parse(await original('d:notes')).deletedAt,stamp);
  assert.deepEqual(JSON.parse(await original(proposalKey)),proposal);
  assert.deepEqual(JSON.parse(await original('auditlog')),seed.auditlog);
  assert.deepEqual(JSON.parse(await original('agents')),[agent.id]);
});

test('readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs',async()=>{
  for(const kind of ['body','index','extra']){
    const x=await exercise();
    if(kind==='body'){
      const live=JSON.parse(await x.kv.get('d:notes'));
      x.kv.map.set('d:notes',{value:JSON.stringify({...live,body:'Different local body'})});
    }else if(kind==='index'){
      const rows=JSON.parse(await x.kv.get('i:notes'));
      rows[0].title='Wrong metadata';
      x.kv.map.set('i:notes',{value:JSON.stringify(rows)});
    }else{
      x.kv.map.set('d:elsewhere',{value:JSON.stringify({...old['d:notes'],slug:'elsewhere'})});
    }
    const writes=contentWrites(x.kv);
    for(let i=0;i<40&&!x.job().detail&&!x.job().receipt;i++)await x.act();
    assert.equal(x.job().detail,'archive_verification_conflict',kind);
    assert.equal(x.job().receipt,undefined);
    assert.equal(contentWrites(x.kv),writes);
  }
});

test('receipt checkpoint write failure does not report success; retry commits the same verified data once',async()=>{
  let failed=false;
  const x=await exercise({failWrite:({key,value})=>{
    if(key==='restore2:job'&&!failed&&JSON.parse(value).stage==='complete'){failed=true;return true;}
    return false;
  }});
  const writes=contentWrites(x.kv);
  await assert.rejects(x.until('complete'),e=>e.code==='archive_write_retry');
  assert.equal((await restoreStatus(x.env)).job.receipt,undefined);
  assert.equal((await restoreStatus(x.env)).job.stage,'inventory');
  const done=await x.until('complete');
  assert.equal(contentWrites(x.kv),writes);
  const before=x.kv.writes;
  assert.deepEqual((await x.act()).receipt,done.receipt);
  assert.equal(x.kv.writes,before);
});

test('orphan history index blocks a supposedly empty destination before writing',async()=>{
  const clock={n:Date.parse(stamp)}, {manifest}=await makeArchive(clock);
  const kv=archiveKV({'i:lost':[{slug:'lost',version:1}]},{now:()=>clock.n,strict:true});
  await assert.rejects(startRestore(setting(kv),{manifest},delay(clock)),e=>e.code==='archive_destination_not_empty');
  assert.equal(contentWrites(kv),0);
  assert.equal(await kv.get('restore2:job'),null);
});

test('previous finished jobs are unverified until explicitly backfilled with a receipt',async()=>{
  const x=await exercise();
  const before=contentWrites(x.kv);
  const entry=x.kv.map.get('restore2:job');
  x.kv.map.set('restore2:job',{...entry,value:JSON.stringify({...JSON.parse(entry.value),stage:'complete'})});
  const legacy=(await restoreStatus(x.env)).job;
  assert.equal(legacy.stage,'unverified');
  assert.equal(legacy.receipt,undefined);
  assert.equal((await x.act('verify_again')).stage,'verify');
  assert.equal((await x.until('complete')).receipt.records,7);
  assert.equal(contentWrites(x.kv),before);
});

test('a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count',async()=>{
  const x=await exercise();
  const list=x.kv.list.bind(x.kv);let omit=true;
  x.kv.list=async q=>{
    if(q.prefix==='h:'&&omit){omit=false;return {keys:[],list_complete:true};}
    return list(q);
  };
  const before=contentWrites(x.kv);
  for(let i=0;i<30&&!x.job().detail;i++)await x.act();
  assert.equal(x.job().stage,'inventory');
  assert.equal(x.job().detail,'archive_verification_pending');
  assert.equal(x.job().inventoryPages,0);
  assert.equal(x.job().receipt,undefined);
  assert.equal((await x.until('complete')).receipt.records,7);
  assert.equal(contentWrites(x.kv),before);
});

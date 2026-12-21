// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshotStep, snapshotManifest, snapshotChunk, listArchiveSnapshots, MAX_ARCHIVE_CHUNK } from '../worker/src/archive-snapshot.mjs';
const day='2026-12-20', now=Date.parse(day+'T06:00:00Z');
function fake() {
  const m=new Map(); let writes=0, calls=0, pages=0;
  return { m, counters:()=>({writes,calls,pages}), get:async (k)=>{calls++;return m.get(k)??null;},
    put:async (k,v,o)=>{writes++; calls++; assert.equal(o.expiration,(Date.parse(day)+14*86400000)/1000);m.set(k,v);},
    list:async ({prefix,limit,cursor})=>{
      calls++;pages++;
      const names=[...m.keys()].filter((k)=>k.startsWith(prefix)).sort();
      const i=Number(cursor||0), slice=names.slice(i,i+limit);
      return { keys:slice.map((name)=>({name})), list_complete:i+slice.length>=names.length, cursor:String(i+slice.length) };
    },
    set:(k,obj)=>m.set(k,JSON.stringify(obj)) };
}
function doc(slug,version,body='body') {return {slug,version,body,title:'title',updated:day+'T00:00:00.000Z'};}
async function run(kv,n=120) {
  for(let i=0;i<n;i++) {
    const before=kv.counters();
    const s=await snapshotStep(kv,day,now);
    const after=kv.counters();
    assert.ok(after.writes-before.writes<=2);
    assert.ok(after.calls-before.calls<350);
    if(s.status==='ready') return s;
    assert.equal(await snapshotManifest(kv,day),null);
  }
  assert.fail('archive did not finalize');
}
test('archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash',async ()=>{
  const kv=fake(), selected=[], expected=new Set();
  const add=(k,v)=>{expected.add(k);kv.set(k,v);};
  // Indexed current docs and a list-only older document.
  for(let j=0;j<5;j++) {
    const name='notes-'+j; selected.push(name);
    add('d:'+name,doc(name,461));
    const meta=[];
    for(let v=1;v<=460;v++) {
      add('h:'+name+':'+String(v).padStart(6,'0'),doc(name,v,'多字节'.repeat(120)));
      if(v>=400) meta.push({version:v});
    }
    kv.set('i:'+name,meta);
  }
  kv.set('docs',selected);
  add('d:orphan',doc('orphan',2));
  add('h:orphan:000001',doc('orphan',1));
  kv.set('agents',['12345678']);
  add('a:12345678',{id:'12345678',name:'test',hash:'not exported',scopes:['read'],spaces:['kb'],created:day+'T00:00:00.000Z'});
  add('auditlog',[]);
  const ready=await run(kv);
  assert.ok(kv.counters().pages>40);
  assert.equal(ready.records,expected.size);
  assert.deepEqual(await snapshotStep(kv,day,now),ready);
  assert.equal((await listArchiveSnapshots(kv,now))[0].chunks,ready.chunks.length);
  const names=new Set();
  for(const r of ready.chunks) {
    const str=await snapshotChunk(kv,day,r.index);
    assert.ok(Buffer.byteLength(str)<=MAX_ARCHIVE_CHUNK);
    for(const [k,v] of JSON.parse(str).records) {
      assert.ok(!names.has(k),k); names.add(k);
      if(k.startsWith('a:')) assert.equal(Object.hasOwn(v,'hash'),false);
    }
  }
  assert.deepEqual(names,expected);
  const bad='bak2:'+day+':chunk:0';
  kv.m.set(bad,kv.m.get(bad).replace('auditlog','auditloX'));
  await assert.rejects(snapshotChunk(kv,day,0),/archive_integrity_error/);
});
test('archive detects index changes on resume and will not expose partial chunks', async ()=>{
  const kv=fake();
  kv.set('docs',['notes']);
  kv.set('d:notes',doc('notes',152));
  const idx=[];
  for(let v=1;v<=151;v++) {
    idx.push({version:v}); kv.set('h:notes:'+String(v).padStart(6,'0'),doc('notes',v));
  }
  kv.set('i:notes',idx);
  const first=await snapshotStep(kv,day,now);
  assert.equal(first.status,'pending');
  assert.equal(await snapshotChunk(kv,day,0),null);
  idx.pop(); kv.set('i:notes',idx);
  await assert.rejects(snapshotStep(kv,day,now),/archive_source_changed/);
  assert.equal(await snapshotManifest(kv,day),null);
});
test('archive splits multibyte large records below byte threshold with stable ordering',async ()=>{
  const kv=fake(), bodies=Array.from({length:7},(_,i)=>'温'.repeat(150000)+i);
  const slugs=bodies.map((_,i)=>'notes-'+i);
  kv.set('docs',slugs);
  slugs.forEach((slug,i)=>kv.set('d:'+slug,doc(slug,1,bodies[i])));
  const ready=await run(kv);
  assert.ok(ready.chunks.length>=4);
  const restored=[];
  for(const {index,bytes} of ready.chunks) {
    const chunk=await snapshotChunk(kv,day,index);
    assert.equal(Buffer.byteLength(chunk),bytes);
    restored.push(...JSON.parse(chunk).records.map(([,v])=>v.body));
  }
  assert.deepEqual(restored,bodies);
});

test('archive exports more than 8 MiB without exceeding a single chunk budget',async()=>{
  const {archiveKV,versionedFixture}=await import('./archive-fixture.mjs');
  const day='2026-12-18';let time=Date.parse(day+'T01:00:00Z');
  const sample=versionedFixture(110),versions=Object.keys(sample).filter(k=>k.startsWith('h:'));
  for(const [i,k] of versions.entries())sample[k].body=String(i).padEnd(90_000,'x');
  const kv=archiveKV(sample,{now:()=>time,strict:true,pageSize:31});
  let manifest;
  for(let i=0;i<200;i++){manifest=await snapshotStep(kv,day,time);time+=1200;if(manifest.status==='ready')break;}
  assert.equal(manifest.status,'ready');
  assert.equal(manifest.records,111);
  assert.ok(manifest.bytes>8*1024*1024);
  let count=0;
  for(const chunk of manifest.chunks) {
    assert.ok(chunk.bytes<=1024*1024);
    count+=JSON.parse(await snapshotChunk(kv,day,chunk.index)).records.length;
  }
  assert.equal(count,111);
  console.log(JSON.stringify({over8MiBBytes:manifest.bytes,records:count,chunks:manifest.chunks.length}));
});

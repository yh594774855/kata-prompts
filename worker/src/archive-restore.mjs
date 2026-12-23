// SPDX-License-Identifier: AGPL-3.0-or-later
import { meta, pad, sha256hex } from './store.mjs';
import { validateArchiveRows } from './backup.mjs';
import { snapshotManifest, snapshotChunk, MAX_ARCHIVE_CHUNK } from './archive-snapshot.mjs';

const JOB = 'restore2:job';
const CONTROL = 'restore2:pause';
const LIMIT = 48;
const GAP = 1100;
const WALK = ['d:','h:','a:','p:','i:'];
const RESUMABLE = ['check','apply','verify','inventory'];
const INVENTORY_PAGES_PER_INVOCATION=5;
export const ARCHIVE_RESTORE_LISTS_PER_UTC_DAY=450;
const CONTROL_CHANGES_PER_UTC_DAY=8;
const enc = new TextEncoder();
const size = s => enc.encode(s).length;
const iso = n => new Date(n).toISOString();
const dayOf = n => iso(n).slice(0, 10);
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const dataKey = /^(?:d:[a-z0-9][a-z0-9-]{1,59}|h:[a-z0-9][a-z0-9-]{1,59}:\d{6,16}|a:[0-9a-f]{8}|p:\d{13}:[A-Za-z0-9_-]{4,8}|auditlog)$/;
const parse = (t) => { try { return JSON.parse(t); } catch { fail('archive_invalid'); } };
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (isObject(v)) return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
const equal = (a,b) => canonical(a) === canonical(b);
const get = async (kv,k,fallback=null) => { const x = await kv.get(k); return x === null ? fallback : parse(x); };
const put = (kv,k,o,opts) => kv.put(k, JSON.stringify(o), opts);
const routeKey = (id,k) => 'restore2:' + id + ':' + k;
export class ArchiveRestoreError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
function fail(code,status) { throw new ArchiveRestoreError(code,status); }

export function validatedManifest(raw) {
  if (!isObject(raw) || raw.format !== 'kata-forum-backup-manifest-v2' || raw.status !== 'ready' ||
      typeof raw.date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(raw.date) ||
      !Number.isFinite(Date.parse(raw.date)) || dayOf(Date.parse(raw.date)) !== raw.date ||
      !Number.isFinite(Date.parse(raw.startedAt)) || !Number.isFinite(Date.parse(raw.completedAt)) ||
      !Array.isArray(raw.chunks) || raw.chunks.length > 4096) fail('archive_manifest_invalid');
  const out = { format: raw.format, date: raw.date, status: raw.status, records: 0, bytes: 0,
    chunks: [], startedAt: raw.startedAt, completedAt: raw.completedAt };
  for (const [index, chunk] of raw.chunks.entries()) {
    if (!isObject(chunk) || chunk.index !== index || !Number.isSafeInteger(chunk.records) || chunk.records < 1 ||
        chunk.records > 108 || !Number.isSafeInteger(chunk.bytes) || chunk.bytes < 1 || chunk.bytes > MAX_ARCHIVE_CHUNK ||
        typeof chunk.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(chunk.sha256)) fail('archive_manifest_invalid');
    out.records += chunk.records;
    out.bytes += chunk.bytes;
    out.chunks.push({ index, records: chunk.records, bytes: chunk.bytes, sha256: chunk.sha256 });
  }
  if (raw.records !== out.records || raw.bytes !== out.bytes) fail('archive_manifest_invalid');
  return out;
}
async function checkedChunk(manifest,index,raw) {
  const expected = manifest.chunks[index];
  if (!expected || typeof raw !== 'string' || size(raw) !== expected.bytes || await sha256hex(raw) !== expected.sha256)
    fail('archive_chunk_integrity',409);
  const value = parse(raw);
  if (!isObject(value) || value.format !== 'kata-forum-backup-part-v2' || value.date !== manifest.date ||
      value.index !== index || !Array.isArray(value.records) || value.records.length !== expected.records ||
      value.records.some(r => !Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'string' || !dataKey.test(r[0])))
    fail('archive_chunk_invalid');
  if (!validateArchiveRows(value.records)) fail('archive_chunk_invalid');
  return value.records;
}
const taskLimit = env => Number(env.ARCHIVE_RESTORE_DAILY_ALLOWANCE);
export const restoreEnabled = env => env.ARCHIVE_RESTORE_ISOLATED === 'yes' && Number.isInteger(taskLimit(env)) &&
  taskLimit(env) >= 150 && taskLimit(env) <= 700;
const localLocks = new WeakSet();
async function one(kv, safe) {
  if (localLocks.has(kv)) fail('archive_wait',429);
  localLocks.add(kv);
  try { return await safe(); } finally { localLocks.delete(kv); }
}
function view(s, more={}) {
  return s ? { id:s.id, date:s.manifest.date, stage:s.stage==='complete'&&!s.receipt?'unverified':s.stage, batch:s.batch, batches:s.batches, paused:s.paused,
    verified:s.verifyCounts?.records||0, inventoryPages:s.inventoryPages||0, detail:s.verifyIssue||undefined, receipt:s.receipt||undefined,
    uploaded:s.uploaded, chunks:s.manifest.chunks.length, records:s.manifest.records, source:s.origin, ...more } : null;
}
async function readJob(kv){
  const s=await get(kv,JOB);
  if(!s)return null;
  const ctrl=await get(kv,CONTROL);
  return ctrl?.id===s.id?{...s,paused:ctrl.paused===true}:s;
}
export async function restoreStatus(env) {
  if (!restoreEnabled(env)) return { enabled:false, job:null };
  const s=await readJob(env.FORUM);
  const day=dayOf(Date.now());
  const meter=await get(env.FORUM,'restore2:budget:'+day);
  const maxWrite=meter?.used>=taskLimit(env), maxList=s?.stage==='inventory'&&(meter?.lists??0)+INVENTORY_PAGES_PER_INVOCATION>ARCHIVE_RESTORE_LISTS_PER_UTC_DAY;
  const pending=s&&s.stage!=='complete'&&(maxWrite||maxList) ? {quotaDay:day,quotaKind:maxWrite?'writes':'lists',detail:'archive_quota_wait'} : {};
  return {enabled:true,autorun:env.ARCHIVE_RESTORE_AUTORUN==='yes',job:view(s,pending)};
}
function active(s,id) {
  if (!s || s.id !== id) fail('archive_job_not_found',404);
}
function safeWindow(now,clock) {
  const wall=clock();
  if(dayOf(wall)!==dayOf(now)||wall%86400000>86400000-30000)fail('archive_quota_wait',429);
}
const providerQuota=e=>e?.status===429||e?.code===429||/quota|\b429\b|rate limit|daily.*limit/i.test(String(e?.message));
function knownError(e) {
  if (e instanceof ArchiveRestoreError) throw e;
  if (providerQuota(e)) fail('archive_quota_wait',429);
  fail('archive_write_retry',503);
}
// Reservations count worst-case writes, including themselves, and are not refunded when execution is uncertain.
async function reservation(env,estimate,now,clock,listEstimate=0) {
  safeWindow(now,clock);
  const day=dayOf(now), k='restore2:budget:'+day;
  const meter=await get(env.FORUM,k,{used:0,lists:0,time:0}), lists=meter.lists??0;
  if(!Number.isSafeInteger(meter.used)||meter.used<0||!Number.isSafeInteger(lists)||lists<0||!Number.isFinite(meter.time))fail('archive_budget_invalid',409);
  if(now-meter.time<GAP)fail('archive_wait',429);
  if(lists+listEstimate>ARCHIVE_RESTORE_LISTS_PER_UTC_DAY)return 'lists';
  if(meter.used+estimate>taskLimit(env)) {
    if(meter.used<taskLimit(env)){
      try {
        safeWindow(now,clock);
        await put(env.FORUM,k,{used:taskLimit(env),lists,time:now},{expirationTtl:3*86400});
      }catch(e){knownError(e);}
    }
    return 'writes';
  }
  try {
    safeWindow(now,clock);
    await put(env.FORUM,k,{used:meter.used+estimate,lists:lists+listEstimate,time:now},{expirationTtl:3*86400});
  }catch(e){knownError(e);}
  return null;
}
function paced(s, now) {
  if (s && now-s.touched<GAP) fail('archive_wait',429);
}
function progress(s,now) { return { ...s,touched:now }; }
async function save(env,s,now,clock) { safeWindow(now,clock); await put(env.FORUM,JOB,progress(s,now)); return {job:view(s)}; }
const budgetView = (s,now,kind='writes') => ({job:view(s,{quotaDay:dayOf(now),quotaKind:kind,detail:'archive_quota_wait'})});
export async function startRestore(env, input, now=Date.now(), clock=()=>now) {
  if (!restoreEnabled(env)) fail('archive_restore_isolation_required',403);
  if (!input || (typeof input.date === 'string') === (input.manifest !== undefined)) fail('archive_manifest_invalid');
  const manifest = validatedManifest(input.date ? await snapshotManifest(env.FORUM,input.date) : input.manifest);
  const fingerprint=await sha256hex(canonical(manifest));
  return one(env.FORUM,async () => {
    const prior = await readJob(env.FORUM);
    if(prior?.fingerprint===fingerprint&&prior.stage!=='abandoned')return {job:view(prior)};
    if(prior&&!['complete','abandoned'].includes(prior.stage))fail('archive_job_exists',409);
    const id=fingerprint.slice(0,16)+'-'+crypto.randomUUID();
    const m=manifest.chunks.length;
    // First isolated use must not write into a working library. An existing exact rebuild's resume uses the same job id.
    const existing=await Promise.all(['docs','agents','props','auditlog'].map(k=>get(env.FORUM,k,[])));
    if (existing.some(x=>!Array.isArray(x)||x.length>0)) fail('archive_destination_not_empty',409);
    // Reserve before listing, even when a subsequent check finds an occupied destination.
    if(await reservation(env,2,now,clock,WALK.length))fail('archive_quota_wait',429);
    // A missing or stale index does not prove that the target is empty.
    const listed=await Promise.all(WALK.map(prefix=>env.FORUM.list({prefix,limit:1})));
    if(listed.some(x=>!Array.isArray(x?.keys)||x.keys.length||!x.list_complete))fail('archive_destination_not_empty',409);
    const batches=manifest.chunks.reduce((n,c)=>n+Math.ceil(c.records/LIMIT),0);
    return save(env,{id,fingerprint,origin:input.date?'snapshot':'file',manifest,uploaded:input.date?m:0,
      stage:input.date||m===0?'check':'upload',paused:false,batch:0,batches,index:0,offset:0},now,clock);
  });
}
export async function uploadRestore(env, input, now=Date.now(), clock=()=>now) {
  if (!restoreEnabled(env)) fail('archive_restore_isolation_required',403);
  return one(env.FORUM,async()=>{
    const s=await readJob(env.FORUM);active(s,input.id);
    const index=input.index;
    if (s.origin!=='file'||!Number.isSafeInteger(index)||index<0||index>s.uploaded) fail('archive_upload_order',409);
    await checkedChunk(s.manifest,index,input.chunk);
    const key=routeKey(s.id,'chunk:'+index);
    const current=await env.FORUM.get(key);
    if (index<s.uploaded) {
      if(current!==input.chunk) fail('archive_chunk_integrity',409);
      return {job:view(s)};
    }
    if(s.stage!=='upload'||s.paused)fail('archive_job_paused',409);
    if(current!==null&&current!==input.chunk)fail('archive_chunk_integrity',409);
    paced(s,now);
    const limited=await reservation(env,current===null?3:2,now,clock);
    if(limited)return budgetView(s,now,limited);
    try {
      if(current===null){safeWindow(now,clock);await env.FORUM.put(key,input.chunk);}
      const uploaded=index+1;
      return await save(env,{...s,uploaded,stage:uploaded===s.manifest.chunks.length?'check':'upload'},now,clock);
    } catch(e) { knownError(e); }
  });
}
function shard(key) {
  let n=0;
  for(let i=0;i<key.length;i++) n=(n*31+key.charCodeAt(i))|0;
  return (n>>>0)%16;
}
const targetValue = (key,value) => key.startsWith('a:') ? {...value,revoked:true} : value;
function advance(s,count) {
  const done=s.offset+count===s.manifest.chunks[s.index].records;
  return { ...s,index:done?s.index+1:s.index,offset:done?0:s.offset+count,batch:s.batch+1 };
}
async function currentSlice(env,s) {
  const key=routeKey(s.id,'chunk:'+s.index);
  const staged=await env.FORUM.get(key);
  // A local dated source has a TTL; pin each verified chunk while checking it. Apply is
  // deliberately possible only from the fully checked, pinned job copy.
  const raw=staged??(s.origin==='snapshot'&&s.stage==='check'?await snapshotChunk(env.FORUM,s.manifest.date,s.index):null);
  const block=await checkedChunk(s.manifest,s.index,raw);
  return {rows:block.slice(s.offset,s.offset+LIMIT),pin:staged===null?[key,raw]:null};
}
function allowExisting(k, before, value) {
  if(before===null || (k==='auditlog' && Array.isArray(before) && before.length===0) || equal(before,targetValue(k,value)))return;
  fail('archive_restore_conflict',409);
}
// Bucket registry prevents duplicate records, links h: rows to a validated d: row and allows
// earlier partial preflight writes to be repeated by the same ordinal, but not a second source row.
async function checkSlice(env,s,rows) {
  const plans=new Map(), pendingDocs=new Map();
  async function shardRows(k) {
    const key=routeKey(s.id,'seen:'+shard(k));
    if(!plans.has(key)) {const old=await get(env.FORUM,key,{});plans.set(key,{old,copy:{...old}});}
    return plans.get(key).copy;
  }
  for(const [i,[key,value]] of rows.entries()) {
    const map=await shardRows(key), pos=s.index+':'+(s.offset+i);
    if(Object.hasOwn(map,key)&&map[key][0]!==pos)fail('archive_duplicate_record',409);
    allowExisting(key,await get(env.FORUM,key),value);
    if(key.startsWith('d:')) pendingDocs.set(key,value.version);
    if(key.startsWith('h:')) {
      const doc='d:'+value.slug, found=pendingDocs.get(doc)??(await shardRows(doc))[doc]?.[1];
      if(!Number.isSafeInteger(found)||value.version>=found)fail('archive_history_parent_invalid',409);
    }
    map[key]=[pos,key.startsWith('d:')?value.version:null];
  }
  const writes=[];
  for(const [k,{old,copy}] of plans) if(!equal(old,copy)) {
    if(size(JSON.stringify(copy))>2*1024*1024)fail('archive_registry_limit',413);
    writes.push([k,copy,undefined]);
  }
  return writes;
}
function buildIndexes(changes, key, value) {
  const p=key.slice(0,2), name=p==='d:'?'docs':p==='a:'?'agents':p==='p:'?'props':p==='h:'?'i:'+value.slug:null;
  if(name) {
    if(!changes.has(name))changes.set(name,[]);
    changes.get(name).push(p==='h:'?meta(value):p==='p:'?key:key.slice(2));
  }
}
async function applySlice(env,rows) {
  const writes=[], indexes=new Map();
  for(const [key,value] of rows) {
    const old=await get(env.FORUM,key);
    allowExisting(key,old,value);
    const desired=targetValue(key,value);
    if(!equal(old,desired))writes.push([key,desired,key.startsWith('p:')?{expirationTtl:60*86400}:undefined]);
    buildIndexes(indexes,key,value);
  }
  for(const [key,list] of indexes) {
    const previous=await get(env.FORUM,key,[]);
    if(!Array.isArray(previous))fail('archive_restore_conflict',409);
    let desired;
    if(key.startsWith('i:')){
      const versions=new Map(previous.map(x=>[x.version,x]));
      for(const row of list) { if(versions.has(row.version)&&!equal(versions.get(row.version),row)) fail('archive_restore_conflict',409);
        versions.set(row.version,row); }
      desired=[...versions.values()].sort((a,b)=>b.version-a.version).slice(0,500);
    } else desired=[...new Set([...previous,...list])].sort();
    if(size(JSON.stringify(desired))>2*1024*1024)fail('archive_registry_limit',413);
    if(!equal(previous,desired))writes.push([key,desired,undefined]);
  }
  return writes;
}
function beginVerify(s) {
  return {...s,stage:'verify',index:0,offset:0,batch:0,verifyIssue:null,
    verifyCounts:{records:0,documents:0,history:0,credentials:0,proposals:0,audit:0},verifiedDigest:null};
}
function pendingValue(){fail('archive_verification_pending',409);}
function verificationConflict(){fail('archive_verification_conflict',409);}
function verifiedReaders(kv,s){
  const cache=new Map();
  const once=k=>{
    if(!cache.has(k))cache.set(k,get(kv,k));
    return cache.get(k);
  };
  const known=async k=>Boolean((await once(routeKey(s.id,'seen:'+shard(k))))?.[k]);
  async function recent(slug){
    const rows=await once('i:'+slug);
    if(rows===null)return null;
    if(!Array.isArray(rows)||rows.length>500||!rows.length)verificationConflict();
    for(const [i,row] of rows.entries()) {
      if(!Number.isSafeInteger(row?.version)||row.version<1||row.slug!==slug||
         (i>0&&rows[i-1].version<=row.version)||!await known('h:'+slug+':'+pad(row.version)))verificationConflict();
    }
    return rows;
  }
  const history=new Map();
  return {once,known,recent:slug=>{
    if(!history.has(slug))history.set(slug,recent(slug));
    return history.get(slug);
  }};
}
const BUSINESS={ 'd:':'documents','h:':'history','a:':'credentials','p:':'proposals' };
const INDEX_COUNTS={ docs:'documents',agents:'credentials',props:'proposals' };
async function verifyRecords(env,s){
  const reader=verifiedReaders(env.FORUM,s);
  const {rows}=await currentSlice(env,s);
  const copy={...s.verifyCounts}, observed=[];
  for(const [key,value] of rows){
    const actual=await reader.once(key);
    if(actual===null)pendingValue();
    if(!equal(actual,targetValue(key,value)))verificationConflict();
    const group=BUSINESS[key.slice(0,2)]||'audit';
    copy[group]++;
    copy.records++;
    if(group==='history'){
      const index=await reader.recent(value.slug);
      if(index===null)pendingValue();
      const got=index.find(row=>row.version===value.version);
      if(got&&!equal(got,meta(value)))verificationConflict();
      if(!got&&(index.length<500||value.version>=index.at(-1).version))pendingValue();
    }else if(group!=='audit'){
      const name=group==='documents'?'docs':group==='credentials'?'agents':'props';
      const list=await reader.once(name);
      const member=group==='proposals'?key:key.slice(2);
      if(list!==null&&!Array.isArray(list))verificationConflict();
      if(!list?.includes(member))pendingValue();
    }
    observed.push([key,actual]);
  }
  const digest=await sha256hex(canonical([s.verifiedDigest,observed]));
  return {...advance(s,rows.length),verifyCounts:copy,verifiedDigest:digest,verifyIssue:null};
}
function beginInventory(s) {
  return {...s,stage:'inventory',walk:0,walkCursor:null,walkLast:'',inventoryPages:0,walkCounts:{documents:0,history:0,credentials:0,proposals:0},verifyIssue:null};
}
async function inventoryPage(env,s,now) {
  const reader=verifiedReaders(env.FORUM,s);
  const prefix=WALK[s.walk], group=BUSINESS[prefix];
  if(prefix){
    const q={prefix,limit:24};
    if(s.walkCursor!==null)q.cursor=s.walkCursor;
    const page=await env.FORUM.list(q);
    if(!Array.isArray(page?.keys)||page.keys.length>24||
       !page.list_complete&&(!page.cursor||page.cursor===s.walkCursor))verificationConflict();
    const counts={...s.walkCounts};let last=s.walkLast||'';
    for(const key of page.keys){
      if(typeof key?.name!=='string'||!key.name.startsWith(prefix)||key.name<=last)verificationConflict();
      last=key.name;
      if(group){
        if(!await reader.known(key.name))verificationConflict();
        taking(counts,group,s.verifyCounts[group]);
      }else{
        const slug=key.name.slice(2);
        if(!await reader.known('d:'+slug))verificationConflict();
        if(!await reader.recent(slug))pendingValue();
      }
    }
    return {...s,walk:page.list_complete?s.walk+1:s.walk,walkCursor:page.list_complete?null:page.cursor,
      walkLast:page.list_complete?'':last,inventoryPages:(s.inventoryPages||0)+1,walkCounts:counts,verifyIssue:null};
  }
  if(s.verifyCounts.records!==s.manifest.records)verificationConflict();
  for(const [index,count] of Object.entries(INDEX_COUNTS)){
    const list=(await reader.once(index))??[];
    if(!Array.isArray(list)||list.some((x,i)=>typeof x!=='string'||i>0&&list[i-1]>=x)||list.length>s.verifyCounts[count])verificationConflict();
    if(list.length!==s.verifyCounts[count])pendingValue();
  }
  for(const [group,count] of Object.entries(s.walkCounts)){
    if(count!==s.verifyCounts[group])return {...beginInventory(s),verifyIssue:'archive_verification_pending'};
  }
  const audited=await reader.once('auditlog');
  if(!s.verifyCounts.audit&&audited!==null&&(!Array.isArray(audited)||audited.length))verificationConflict();
  return {...s,stage:'complete',verifyIssue:null,receipt:{
    format:'kata-restore-receipt-v1',job:s.id,manifestSha256:s.fingerprint,normalizedDigest:s.verifiedDigest??await sha256hex('[]'),
    verifiedAt:iso(now),records:s.verifyCounts.records,history:s.verifyCounts.history,
    documents:s.verifyCounts.documents,revokedCredentials:s.verifyCounts.credentials,proposals:s.verifyCounts.proposals,
    auditRecord:s.verifyCounts.audit===1,scope:'isolated-single-writer; no cross-region proof'
  }};
}
function taking(counts,group,max) {
  if(++counts[group]>max)verificationConflict();
}
async function verifyStep(env,s,now){
  if(s.stage==='inventory'){
    let next=s;
    // Keep at most five bounded inventory pages per request. This is important for
    // a small library: crossing its five prefixes should not exhaust the UI rate limit.
    for(let remaining=INVENTORY_PAGES_PER_INVOCATION;remaining>0&&next.stage==='inventory';remaining--){
      next=await inventoryPage(env,next,now);
      if(next.verifyIssue)break;
    }
    return next;
  }
  const next=s.index===s.manifest.chunks.length?s:await verifyRecords(env,s);
  return next.batch===next.batches?beginInventory(next):next;
}
export async function actRestore(env,input,now=Date.now(),clock=()=>now) {
  if(!restoreEnabled(env))fail('archive_restore_isolation_required',403);
  return one(env.FORUM,async()=>{
    const s=await readJob(env.FORUM);active(s,input.id);
    const redo=input.op==='verify_again'&&s.stage==='complete'&&!s.receipt;
    if(['complete','abandoned'].includes(s.stage)&&!redo)return {job:view(s)};
    if(!redo&&!['pause','continue','begin','next','abandon'].includes(input.op))fail('archive_action_invalid');
    if(input.op==='next'&&(s.paused||!RESUMABLE.includes(s.stage)))return {job:view(s)};
    if(input.op==='pause'&&s.paused||input.op==='continue'&&!s.paused||input.op==='begin'&&(s.paused||s.stage!=='ready'))return {job:view(s)};
    paced(s,now);
    if(input.op==='abandon'&&!['upload','check','ready'].includes(s.stage))fail('archive_cannot_abandon',409);
    let writes=[], next=s, pin=null, reservedInventory=false;
    if((input.op==='pause'||input.op==='continue')&&env.ARCHIVE_RESTORE_AUTORUN==='yes'){
      const last=await get(env.FORUM,CONTROL);
      if(last&&now-last.time<GAP)fail('archive_wait',429);
      const paused=input.op==='pause', day=dayOf(now), spent=last?.quotaDay===day?(last.quotaWrites??0):0;
      if(!Number.isSafeInteger(spent)||spent<0)fail('archive_budget_invalid',409);
      // Leave a final slot for pause rather than trapping an active job after a resume.
      if(spent>=CONTROL_CHANGES_PER_UTC_DAY-(paused?0:1))return budgetView(s,now,'controls');
      safeWindow(now,clock);
      // This is a separate owner control, not the executor checkpoint. Cron never rewrites it.
      // A batch already executing may finish; the next step reads the control before planning.
      try{await put(env.FORUM,CONTROL,{id:s.id,paused,time:now,quotaDay:day,quotaWrites:spent+1});}catch(e){knownError(e);}
      return {job:view({...s,paused})};
    }
    if(redo)next=beginVerify(s);
    else if(input.op==='abandon')next={...s,stage:'abandoned',paused:false};
    else if(input.op==='pause'||input.op==='continue')next={...s,paused:input.op==='pause'};
    else if(input.op==='begin')next=s.batches?{...s,stage:'apply',index:0,offset:0,batch:0}:beginVerify(s);
    else if(['verify','inventory'].includes(s.stage)){
      if(s.stage==='inventory'){
        const expectedCalls=s.walk<WALK.length?INVENTORY_PAGES_PER_INVOCATION:0;
        const limited=await reservation(env,2,now,clock,expectedCalls);
        if(limited)return budgetView(s,now,limited);
        reservedInventory=true;
      }
      try { next=await verifyStep(env,s,now); }
      catch(e){
        if(providerQuota(e))return budgetView(s,now,s.stage==='inventory'?'lists':'writes');
        if(!(e instanceof ArchiveRestoreError)||!['archive_verification_pending','archive_verification_conflict','archive_chunk_integrity'].includes(e.code))throw e;
        if(s.verifyIssue===e.code)return {job:view(s)};
        next={...s,verifyIssue:e.code};
      }
    }
    else if(s.index===s.manifest.chunks.length&&s.stage==='check')next={...s,stage:'ready'};
    else {
      const part=await currentSlice(env,s),rows=part.rows;pin=part.pin;
      writes=s.stage==='check'?await checkSlice(env,s,rows):await applySlice(env,rows);
      next=advance(s,rows.length);
      if(next.batch===next.batches)next=s.stage==='check'?{...next,stage:'ready'}:beginVerify(next);
    }
    const estimate=writes.length+2+Number(Boolean(pin));
    if(estimate>150)fail('archive_batch_limit',413);
    if(!reservedInventory){
      const limited=await reservation(env,estimate,now,clock);
      if(limited)return budgetView(s,now,limited);
    }
    try {
      if(pin){safeWindow(now,clock);await env.FORUM.put(...pin);}
      for(const [key,value,options] of writes){safeWindow(now,clock);await put(env.FORUM,key,value,options);}
      return await save(env,next,now,clock);
    } catch(e){knownError(e);}
  });
}

export async function restoreCron(env,now=Date.now(),clock=()=>now) {
  if(!restoreEnabled(env)||env.ARCHIVE_RESTORE_AUTORUN!=='yes')return null;
  const s=await readJob(env.FORUM);
  if(!s||s.paused||!RESUMABLE.includes(s.stage))return null;
  return actRestore(env,{id:s.id,op:'next'},now,clock);
}

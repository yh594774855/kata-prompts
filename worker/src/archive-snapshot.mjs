// SPDX-License-Identifier: AGPL-3.0-or-later
import { sha256hex, pad } from './store.mjs';

const DAY = 86400000;
export const MAX_ARCHIVE_CHUNK = 1024 * 1024;
const MAX_STEPS = 108;
export const SOURCE_LISTS_PER_STEP = 6;
const MAX_CHUNKS = 4096;
const FORMAT = 'kata-forum-backup-manifest-v2';
const PART = 'kata-forum-backup-part-v2';
const STAGES = ['audit','d-index','a-index','p-index','h-index','d-list','a-list','p-list','h-list','verify','complete'];
const INDEX = { d: 'docs', a: 'agents', p: 'props' };
const MATCH = {
  d:/^d:[a-z0-9][a-z0-9-]{1,59}$/,
  a:/^a:[0-9a-f]{8}$/,
  p:/^p:\d{13}:[A-Za-z0-9_-]{4,8}$/,
  h:/^h:[a-z0-9][a-z0-9-]{1,59}:\d{6,16}$/,
};
const enc = new TextEncoder();
const bytes = (s) => enc.encode(s).byteLength;
const key = (day,type) => `bak2:${day}:${type}`;
const chunkKey = (day,n) => key(day,'chunk:'+n);
const iso = (t) => new Date(t).toISOString();
const dayOf = (t) => iso(t).slice(0,10);
const hasOwn = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
export class ArchiveSnapshotError extends Error {
  constructor(code,status=400) { super(code); this.code=code; this.status=status; }
}
const fail = (code,status) => { throw new ArchiveSnapshotError(code,status); };
function dayTime(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) fail('bad_archive_date');
  const t=Date.parse(day);
  if (!Number.isFinite(t) || dayOf(t) !== day) fail('bad_archive_date');
  return t;
}
function parse(s) {
  try { return JSON.parse(s); } catch { fail('archive_source_invalid',409); }
}
function normalizePrefix(c,k) {
  const name = c==='p' ? k : c+':'+k;
  if (typeof k !== 'string' || !MATCH[c].test(name)) fail('archive_source_invalid',409);
  return name;
}
function credential(a,id) {
  const str=(v,max)=>typeof v==='string'&&v.length<=max;
  if(!a||a.id!==id||!str(a.name,40)||!str(a.created,40)||!Array.isArray(a.scopes)||
      !a.scopes.every((x)=>['read','write','propose'].includes(x))||!Array.isArray(a.spaces)||
      a.spaces.length>20||!a.spaces.every((x)=>typeof x==='string'&&(x==='*'||/^[a-z0-9][a-z0-9-]{0,29}$/.test(x)))||
      (a.lastUsed!==undefined&&!str(a.lastUsed,40))||(a.expiresAt!=null&&!str(a.expiresAt,40))||
      (a.ipRanges!==undefined&&(!Array.isArray(a.ipRanges)||a.ipRanges.length>20||a.ipRanges.some((x)=>!str(x,80))))||
      (a.writeSpaces!==undefined&&(!Array.isArray(a.writeSpaces)||!a.writeSpaces.length||a.writeSpaces.length>20||!a.writeSpaces.every((x)=>typeof x==='string'&&(x==='*'||/^[a-z0-9][a-z0-9-]{0,29}$/.test(x))))))
    fail('archive_source_invalid',409);
  return {id:a.id,name:a.name,scopes:a.scopes,spaces:a.spaces,...(Array.isArray(a.writeSpaces)?{writeSpaces:a.writeSpaces}:{}),created:a.created,lastUsed:a.lastUsed||'',revoked:!!a.revoked,
    ...(typeof a.expiresAt === 'string' || a.expiresAt === null ? {expiresAt:a.expiresAt}:{}),
    ...(Array.isArray(a.ipRanges) ? {ipRanges:a.ipRanges}:{}),
  };
}
function cleanRecord(k,s) {
  const v=parse(s);
  if(k==='auditlog') {
    if(!Array.isArray(v)) fail('archive_source_invalid',409);
    return v;
  }
  if(!v || typeof v!=='object' || Array.isArray(v)) fail('archive_source_invalid',409);
  if(k.startsWith('a:')) return credential(v,k.slice(2));
  if((k.startsWith('d:')||k.startsWith('h:')) && v.slug!==k.split(':')[1]) fail('archive_source_invalid',409);
  if(k.startsWith('h:') && pad(v.version)!==k.split(':')[2]) fail('archive_source_invalid',409);
  if(k.startsWith('p:') && v.key!==k) fail('archive_source_invalid',409);
  return v;
}

function progress(day,now) {
  return { date:day, phase:'audit', offset:0, historyOffset:0, cursor:null, page:null, signatures:{}, historySignatures:{},
    chunks:[], records:0, bytes:0, startedAt:iso(now) };
}
function advance(s) {
  s.phase=STAGES[STAGES.indexOf(s.phase)+1]; s.offset=0; s.historyOffset=0; s.cursor=null; s.page=null;
}
function pending(s) { return { date:s.date,status:'pending',phase:s.phase,chunks:s.chunks.length,records:s.records,bytes:s.bytes,startedAt:s.startedAt }; }

async function reader(kv,s) {
  const indices=new Map(), recentHistory=new Map();
  async function index(c) {
    if(indices.has(c)) return indices.get(c);
    const raw=(await kv.get(INDEX[c]))||'[]';
    const list=parse(raw);
    if(!Array.isArray(list)||list.length>10000) fail('archive_index_limit',413);
    const names=[...new Set(list.map((name)=>normalizePrefix(c,name)))].sort();
    const sig=await sha256hex(JSON.stringify(names));
    if(hasOwn(s.signatures,c)&&s.signatures[c]!==sig) fail('archive_source_changed',409);
    s.signatures[c]=sig;
    const result={names,set:new Set(names)};
    indices.set(c,result); return result;
  }
  async function history(slug) {
    if(recentHistory.has(slug)) return recentHistory.get(slug);
    const list=parse((await kv.get('i:'+slug))||'[]');
    if(!Array.isArray(list)||list.length>500||list.some((v)=>!Number.isSafeInteger(v?.version)||v.version<1))
      fail('archive_source_invalid',409);
    const names=[...new Set(list.map((v)=>'h:'+slug+':'+pad(v.version)))].sort();
    const signature=await sha256hex(JSON.stringify(names));
    if(hasOwn(s.historySignatures,slug)&&s.historySignatures[slug]!==signature) fail('archive_source_changed',409);
    const result={names,set:new Set(names),signature};
    recentHistory.set(slug,result); return result;
  }
  let listCalls=0;
  async function next() {
    if(s.phase==='complete') return null;
    if(s.phase==='audit') {
      const v=await kv.get('auditlog');
      if(v===null) { advance(s); return {}; }
      return {k:'auditlog',v,consume:()=>advance(s)};
    }
    if(s.phase==='verify') {
      const {names}=await index('d');
      await index('a'); await index('p');
      if(s.offset>=names.length) advance(s);
      else { await history(names[s.offset].slice(2)); s.offset++; }
      return {};
    }
    const [c,method]=s.phase.split('-');
    if(method==='index') {
      const primary=await index(c==='h'?'d':c);
      const name=primary.names[s.offset];
      if(!name) { advance(s); return {}; }
      if(c!=='h') return {k:name,consume:()=>s.offset++, indexed:true};
      const h=await history(name.slice(2));
      s.historySignatures[name.slice(2)]=h.signature;
      if(s.historyOffset>=h.names.length) { s.offset++; s.historyOffset=0; return {}; }
      return {k:h.names[s.historyOffset],consume:()=>s.historyOffset++,indexed:true};
    }
    if(!s.page) {
      if(listCalls>=SOURCE_LISTS_PER_STEP)return {suspend:true};
      listCalls++;
      const args={prefix:c+':',limit:48,...(s.cursor?{cursor:s.cursor}:{})};
      const page=await kv.list(args);
      if(!page||!Array.isArray(page.keys)||page.keys.length>48) fail('archive_source_invalid',409);
      if(!page.list_complete&&(!page.cursor||page.cursor===s.cursor)) fail('archive_cursor_invalid',409);
      s.page={names:page.keys.map((x)=>x.name),next:page.list_complete?null:page.cursor};
      s.offset=0;
    }
    if(s.offset>=s.page.names.length) {
      if(!s.page.next) advance(s);
      else { s.cursor=s.page.next; s.page=null; s.offset=0; }
      return {};
    }
    const k=s.page.names[s.offset];
    if(typeof k!=='string'||!MATCH[c].test(k)) fail('archive_source_invalid',409);
    const primary=await index(c==='h'?'d':c);
    const occupied=c==='h' ? primary.set.has('d:'+k.split(':')[1])&&(await history(k.split(':')[1])).set.has(k) : primary.set.has(k);
    if(occupied) { s.offset++; return {}; }
    return {k,consume:()=>s.offset++,indexed:false};
  }
  return {next};
}

export async function snapshotManifest(kv,day) {
  dayTime(day);
  const raw=await kv.get(key(day,'manifest'));
  if(raw===null) return null;
  const m=parse(raw);
  if(m?.format!==FORMAT||m.date!==day||m.status!=='ready'||!Array.isArray(m.chunks)||m.chunks.length>MAX_CHUNKS)
    fail('archive_manifest_invalid',409);
  if(!m.chunks.every((x,i)=>x.index===i&&Number.isSafeInteger(x.records)&&x.records>0&&
      Number.isSafeInteger(x.bytes)&&x.bytes>0&&x.bytes<=MAX_ARCHIVE_CHUNK&&/^[a-f0-9]{64}$/.test(x.sha256))||
      m.records!==m.chunks.reduce((n,x)=>n+x.records,0)||m.bytes!==m.chunks.reduce((n,x)=>n+x.bytes,0))
    fail('archive_manifest_invalid',409);
  return m;
}

export async function snapshotStep(kv,day,now=Date.now()) {
  const dayStart=dayTime(day), expiration=Math.floor((dayStart+14*DAY)/1000);
  if(dayStart>now||expiration*1000-now<60_000) fail('archive_date_unavailable',409);
  const complete=await snapshotManifest(kv,day);
  if(complete) return complete;
  if(await kv.get(key(day,'failed')))fail('archive_snapshot_failed',409);
  const existing=await kv.get(key(day,'state'));
  const s=existing===null?progress(day,now):parse(existing);
  if(s?.date!==day||!STAGES.includes(s?.phase)||!Array.isArray(s?.chunks)) fail('archive_state_invalid',409);
  const {next}=await reader(kv,s);
  const head=JSON.stringify({format:PART,date:day,index:s.chunks.length}).slice(0,-1)+',"records":[';
  const pairs=[]; let size=bytes(head)+2;
  if(s.phase==='complete') {
    const m={format:FORMAT,date:day,status:'ready',records:s.records,bytes:s.bytes,chunks:s.chunks,
      startedAt:s.startedAt,completedAt:iso(now),consistency:'eventual KV; quiesce writers during export'};
    if(await snapshotManifest(kv,day)) return snapshotManifest(kv,day);
    await kv.put(key(day,'manifest'),JSON.stringify(m),{expiration});
    return m;
  }
  for(let i=0;i<MAX_STEPS&&s.phase!=='complete';i++) {
    const entry=await next();
    if(entry?.suspend) break;
    if(!entry?.k) continue;
    const raw=hasOwn(entry,'v')?entry.v:await kv.get(entry.k);
    if(raw===null) {
      if(entry.indexed&&entry.k.startsWith('p:')) { entry.consume(); continue; }
      fail('archive_source_changed',409);
    }
    if(bytes(raw)>MAX_ARCHIVE_CHUNK) fail('archive_record_too_large',413);
    const part=JSON.stringify([entry.k,cleanRecord(entry.k,raw)]), cost=bytes(part)+Number(pairs.length>0);
    if(cost+bytes(head)+2>MAX_ARCHIVE_CHUNK) fail('archive_record_too_large',413);
    if(size+cost>MAX_ARCHIVE_CHUNK) break;
    pairs.push(part); size+=cost; entry.consume();
  }
  if(pairs.length) {
    if(s.chunks.length>=MAX_CHUNKS) fail('archive_chunk_limit',413);
    const index=s.chunks.length, blob=head+pairs.join(',')+']}';
    const sha256=await sha256hex(blob);
    const saved=await kv.get(chunkKey(day,index));
    if(saved!==null&&saved!==blob) fail('archive_source_changed',409);
    if(saved===null)await kv.put(chunkKey(day,index),blob,{expiration});
    s.chunks.push({index,sha256,bytes:size,records:pairs.length});
    s.bytes+=size; s.records+=pairs.length;
  }
  await kv.put(key(day,'state'),JSON.stringify(s),{expiration});
  return pending(s);
}

export async function snapshotChunk(kv,day,index) {
  if(!Number.isSafeInteger(index)||index<0) fail('bad_archive_chunk');
  const m=await snapshotManifest(kv,day);
  const ref=m?.chunks[index];
  if(!ref) return null;
  const body=await kv.get(chunkKey(day,index));
  if(body===null||bytes(body)!==ref.bytes||await sha256hex(body)!==ref.sha256) fail('archive_integrity_error',409);
  const chunk=parse(body);
  if(chunk?.format!==PART||chunk.date!==day||chunk.index!==index||!Array.isArray(chunk.records)||chunk.records.length!==ref.records)
    fail('archive_integrity_error',409);
  return body;
}
export async function listArchiveSnapshots(kv,now=Date.now()) {
  const items=[];
  for(let i=0;i<14;i++) {
    const m=await snapshotManifest(kv,dayOf(now-i*DAY));
    if(m) items.push({date:m.date,bytes:m.bytes,records:m.records,chunks:m.chunks.length,completedAt:m.completedAt});
  }
  return items;
}

export async function snapshotProgress(kv, day) {
  dayTime(day);
  const done=await snapshotManifest(kv,day);
  if(done)return {date:day,status:'ready',records:done.records,chunks:done.chunks.length,bytes:done.bytes};
  const failed=await kv.get(key(day,'failed'));
  if(failed!==null)return {date:day,status:'failed',error:parse(failed).error,records:0,chunks:0};
  const raw=await kv.get(key(day,'state'));
  return raw===null?null:pending(parse(raw));
}

export async function recordSnapshotFailure(kv,day,error,now){
  if(!['archive_source_changed','archive_record_too_large','archive_source_invalid','archive_state_invalid','archive_manifest_invalid','archive_index_limit','archive_chunk_limit'].includes(error))return false;
  const expiration=Math.floor((dayTime(day)+14*DAY)/1000);
  if(expiration*1000-now<60_000)return false;
  if(!await kv.get(key(day,'failed')))await kv.put(key(day,'failed'),JSON.stringify({error}),{expiration});
  return true;
}

// SPDX-License-Identifier: AGPL-3.0-or-later
import { readBody } from './store.mjs';
import { MAX_ARCHIVE_CHUNK,SOURCE_LISTS_PER_STEP,ArchiveSnapshotError,listArchiveSnapshots,snapshotStep,snapshotManifest,snapshotChunk,snapshotProgress,recordSnapshotFailure } from './archive-snapshot.mjs';
import { ArchiveRestoreError,startRestore,uploadRestore,actRestore,restoreStatus,restoreCron } from './archive-restore.mjs';

const DAY=86400000;
const dateOf=(n)=>new Date(n).toISOString().slice(0,10);
const noStore={'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'};
const running=new WeakSet(), lastRequest=new WeakMap();
const known=(e)=>e instanceof ArchiveSnapshotError||e instanceof ArchiveRestoreError;
function halt(code,status){throw new ArchiveSnapshotError(code,status);}
export const ARCHIVE_SOURCE_WRITES_PER_UTC_DAY=240;
export const ARCHIVE_SOURCE_LISTS_PER_UTC_DAY=360;
const SOURCE_RESERVE_WRITES=4;
const quotaFailure=e=>e?.status===429||e?.code===429||/quota|\b429\b|daily.*limit/i.test(String(e?.message));
function checkSourceUTC(now,clock){
  const at=clock();
  if(dateOf(at)!==dateOf(now)||at%DAY>DAY-30000)halt('archive_snapshot_quota_wait',429);
}
async function reserveSource(kv,now){
  const day=dateOf(now), key='archive2:source-budget:'+day, raw=await kv.get(key);
  const meter=raw===null?{writes:0,lists:0,at:0}:JSON.parse(raw);
  if(![meter.writes,meter.lists,meter.at].every(Number.isSafeInteger)||meter.writes<0||meter.lists<0)
    halt('archive_source_budget_invalid',409);
  if(now-meter.at<1100)halt('archive_wait',429);
  if(meter.writes+SOURCE_RESERVE_WRITES>ARCHIVE_SOURCE_WRITES_PER_UTC_DAY||
     meter.lists+SOURCE_LISTS_PER_STEP>ARCHIVE_SOURCE_LISTS_PER_UTC_DAY)return false;
  await kv.put(key,JSON.stringify({writes:meter.writes+SOURCE_RESERVE_WRITES,lists:meter.lists+SOURCE_LISTS_PER_STEP,at:now}),{expirationTtl:3*86400});
  return true;
}
async function progressOrFailure(kv,date,now,clock){
  if(running.has(kv)||now-(lastRequest.get(kv)||0)<1100)halt('archive_wait',429);
  const hold=()=>({date,status:'quota',error:'archive_snapshot_quota_wait',quotaDay:dateOf(now)});
  running.add(kv);lastRequest.set(kv,now);
  const writes={get:(...args)=>kv.get(...args),list:(...args)=>kv.list(...args),
    put:(...args)=>{checkSourceUTC(now,clock);return kv.put(...args);}};
  try{
    const status=await snapshotProgress(kv,date);
    if(status?.status==='ready'||status?.status==='failed')return status;
    checkSourceUTC(now,clock);
    if(!await reserveSource(writes,now))return hold();
    try{return await snapshotStep(writes,date,now);}
    catch(e){
      if(e instanceof ArchiveSnapshotError&&await recordSnapshotFailure(writes,date,e.code,now))
        return {date,status:'failed',error:e.code,records:0,chunks:0};
      throw e;
    }
  }catch(e){
    if(e instanceof ArchiveSnapshotError&&e.code!=='archive_snapshot_quota_wait')throw e;
    if(quotaFailure(e))return hold();
    throw e;
  }
  finally{running.delete(kv);}
}
async function readArchive(path,kv,url,H){
  const date=url.searchParams.get('date'), missing=()=>H.err('archive_not_ready',404,noStore);
  if(path==='days'){
    const now=Date.now(),today=dateOf(now),ready=(await listArchiveSnapshots(kv,now)).map(x=>({...x,status:'ready'}));
    const before=ready.some(x=>x.date===today)?null:await snapshotProgress(kv,today);
    return H.json({items:before?[before,...ready]:ready},200,noStore);
  }
  if(path==='manifest'){
    const m=await snapshotManifest(kv,date);return m?H.json(m,200,noStore):missing();
  }
  if(path==='chunk'){
    const ref=url.searchParams.get('index');
    if(!/^\d{1,5}$/.test(ref||''))return H.err('bad_archive_chunk',400,noStore);
    const body=await snapshotChunk(kv,date,Number(ref));
    return body?H.respond(body,200,'application/json; charset=utf-8',noStore):missing();
  }
  return H.err('not_found',404,noStore);
}
export async function archiveReadOnly(req,env,url,path,H){
  try {return await readArchive(path,env.FORUM,url,H);}
  catch(e){if(known(e))return H.err(e.code,e.status,noStore);throw e;}
}
export async function forumArchive(req,env,url,path,H,stepUp){
  try {
    if(req.method==='GET'){
      if(path==='job')return H.json(await restoreStatus(env),200,noStore);
      return await readArchive(path,env.FORUM,url,H);
    }
    if(req.method!=='POST')return H.err('method_not_allowed',405,noStore);
    if(!await stepUp())return H.err('reauth_required',428,noStore);
    // Chunk JSON is transmitted as a single JSON string, with at most twice its raw UTF-8 size.
    const cap=(path==='upload'?2*MAX_ARCHIVE_CHUNK+4096:path==='start'?2*MAX_ARCHIVE_CHUNK:8192);
    const b=await readBody(req,cap,(code,status)=>new ArchiveRestoreError(code,status));
    if(!b||typeof b!=='object'||Array.isArray(b))return H.err('invalid_json',400,noStore);
    let result;
    if(path==='snapshot'){
      if(env.ARCHIVE_RESTORE_ISOLATED==='yes')halt('archive_destination_read_only',409);
      const now=Date.now(), day=dateOf(now);
      if(b.date!==undefined&&b.date!==day)halt('archive_date_unavailable',409);
      if(env.ARCHIVE_CRON_MODE==='yes')halt('archive_cron_only',409);
      const s=await progressOrFailure(env.FORUM,day,now,Date.now);
      result={snapshot:{...s,chunks:Array.isArray(s.chunks)?s.chunks.length:s.chunks}};
    }else if(path==='start')result=await startRestore(env,b,Date.now(),Date.now);
    else if(path==='upload')result=await uploadRestore(env,b,Date.now(),Date.now);
    else if(path==='action'){
      if(b.op==='next'&&env.ARCHIVE_RESTORE_AUTORUN==='yes')halt('archive_cron_only',409);
      result=await actRestore(env,b,Date.now(),Date.now);
    }else return H.err('not_found',404,noStore);
    return H.json(result,200,noStore);
  }catch(e){if(known(e))return H.err(e.code,e.status,noStore);throw e;}
}
// Configure */5 * * * on the chosen isolated writer. Do not run HTTP snapshot steps in this mode.
// For source KV, do no work when today's manifest is ready, and never change a previously ready date.
export async function archiveScheduled(env,now,clock=()=>now){
  if(!env.FORUM)return null;
  if(env.ARCHIVE_RESTORE_ISOLATED==='yes')return restoreCron(env,now,clock);
  if(env.ARCHIVE_CRON_MODE!=='yes')return null;
  const today=dateOf(now);
  // Do not start/continue close to UTC rollover; each dated manifest remains independent.
  if(now%DAY>DAY-10*60*1000)return null;
  for(let ago=13;ago>0;ago--){
    const day=dateOf(now-ago*DAY);
    const state=await snapshotProgress(env.FORUM,day);
    if(state?.status==='pending')return progressOrFailure(env.FORUM,day,now,clock);
  }
  const state=await snapshotProgress(env.FORUM,today);
  if(state?.status==='failed'||state?.status==='ready')return state;
  return progressOrFailure(env.FORUM,today,now,clock);
}

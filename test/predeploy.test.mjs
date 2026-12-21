import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,stat,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {snapshotBeforeDeploy} from '../scripts/predeploy-snapshot.mjs';
test('release guard requires private verified export and never follows redirect',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'kata-private-'));const env={KATA_PRIVATE_BACKUP_DIR:dir,ADMIN_TOKEN:'f'.repeat(32)};
  try{
    await assert.rejects(()=>snapshotBeforeDeploy(env,async()=>new Response('unavailable',{status:503})));
    await assert.rejects(()=>snapshotBeforeDeploy(env,async()=>Response.json({})));
    const snap={format:'kata-forum-backup-v1',createdAt:new Date().toISOString(),records:{},audit:[]};
    const name=await snapshotBeforeDeploy(env,async(_url,options)=>{assert.equal(options.redirect,'error');return Response.json(snap);});
    const output=join(dir,name);assert.deepEqual(JSON.parse(await readFile(output)),snap);assert.equal((await stat(output)).mode&0o777,0o600);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('piecewise archive download pins manifest, validates hashes and leaves no damaged finished file',async()=>{
  const {readdir}=await import('node:fs/promises');
  const {createHash}=await import('node:crypto');
  const {downloadArchive}=await import('../scripts/archive-download.mjs');
  const dig=x=>createHash('sha256').update(x).digest('hex');
  const dir=await mkdtemp(join(tmpdir(),'kata-archive-'));
  const date='2026-12-20',now=date+'T06:00:00.000Z';
  const part=JSON.stringify({format:'kata-forum-backup-part-v2',date,index:0,records:[['auditlog',[]]]});
  const bytes=Buffer.byteLength(part);
  const head=JSON.stringify({format:'kata-forum-backup-manifest-v2',date,status:'ready',records:1,bytes,
    chunks:[{index:0,records:1,bytes,sha256:dig(part)}],startedAt:now,completedAt:now});
  const env={KATA_PRIVATE_BACKUP_DIR:dir,ADMIN_TOKEN:'f'.repeat(32),KATA_ARCHIVE_DATE:date,KATA_ARCHIVE_EXPECTED_MANIFEST_SHA256:dig(head)};
  try{
    const bad=async(url)=>new Response(url.includes('/manifest?')?head:part.slice(0,-1)+' ');
    await assert.rejects(downloadArchive(env,bad),/archive_download_hash_mismatch/);
    assert.deepEqual(await readdir(dir),[]);
    const downloaded=await downloadArchive(env,async(url,opt)=>{assert.equal(opt.redirect,'error');return new Response(url.includes('/manifest?')?head:part);});
    assert.equal(downloaded.fingerprint,dig(head));
    const path=join(dir,downloaded.file);
    assert.equal(await readFile(path,'utf8'),head+'\n'+part+'\n');
    assert.equal((await stat(path)).mode&0o777,0o600);
  }finally{await rm(dir,{recursive:true,force:true});}
});

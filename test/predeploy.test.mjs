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
